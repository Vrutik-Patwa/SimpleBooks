using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Staff;

// Joined is false until the person has chosen a password or signed in with Google, X or GitHub
public record StaffMember(Guid Id, string Name, string Email, string Role, bool Joined);

// Without a password, the admin gets an invite link to share instead, which is also emailed when it can be
public record NewStaffMember(string? Name, string? Email, string? Role, string? Password = null);

public record AddedStaffMember(StaffMember Member, string? InviteLink, bool Emailed);

// Send emails the new link to the staff member as well
public record InviteRequest(bool Send = false);

public record InviteLink(string Link, bool Emailed);

public record RoleChange(string Role);

public static class StaffEndpoints
{
    // Emails are unique across all businesses, so the address may belong to someone in another one
    private const string EmailTaken = "This email already has a SimpleBooks account";

    public static void MapStaffEndpoints(this IEndpointRouteBuilder app)
    {
        // As in the app, only admins see and manage the team
        var staff = app.MapGroup("/api/staff").RequireAuthorization(Policies.Admin);
        staff.MapGet("/", List);
        staff.MapPost("/", Add);
        staff.MapPut("/{id:guid}/role", ChangeRole);
        staff.MapPost("/{id:guid}/invite", NewInvite);
        staff.MapDelete("/{id:guid}", Remove);
    }

    private static async Task<Ok<StaffMember[]>> List(
        AppDbContext db, ICurrentBusiness business, CancellationToken cancellationToken) =>
        TypedResults.Ok(await db.Users
            .Where(u => u.BusinessId == business.Id)
            .OrderBy(u => u.Name)
            .Select(u => new StaffMember(
                u.Id, u.Name, u.Email ?? "", u.Role,
                u.PasswordHash != null || db.UserLogins.Any(l => l.UserId == u.Id)))
            .ToArrayAsync(cancellationToken));

    private static async Task<Results<Created<AddedStaffMember>, ValidationProblem>> Add(
        NewStaffMember input, HttpContext http, ICurrentBusiness business, UserManager<User> users, InviteMailer invites,
        CancellationToken cancellationToken)
    {
        var check = new Validation();
        var name = check.Name("name", input.Name, "Name is required");
        var email = check.EmailAddress("email", input.Email);
        if (!Roles.IsValid(input.Role))
        {
            check.Add("role", "Choose admin or staff");
        }
        if (!check.IsValid)
        {
            return check.Problem();
        }

        var member = new User { Name = name, UserName = email, Email = email, Role = input.Role!, BusinessId = business.Id!.Value };
        var withPassword = !string.IsNullOrEmpty(input.Password);
        var result = withPassword ? await users.CreateAsync(member, input.Password!) : await users.CreateAsync(member);
        if (!result.Succeeded)
        {
            return TypedResults.ValidationProblem(Accounts.Errors(result, EmailTaken));
        }

        var link = withPassword ? null : await Invites.LinkAsync(users, member);
        var emailed = link is not null && await invites.SendAsync(member, link, http, cancellationToken);
        return TypedResults.Created(
            $"/api/staff/{member.Id}",
            new AddedStaffMember(new StaffMember(member.Id, member.Name, email, member.Role, withPassword), link, emailed));
    }

    // There must always be at least one admin
    private static async Task<Results<NoContent, NotFound, ValidationProblem>> ChangeRole(
        Guid id, RoleChange change, AppDbContext db, ICurrentBusiness business, UserManager<User> users,
        CancellationToken cancellationToken)
    {
        if (!Roles.IsValid(change.Role))
        {
            return Invalid("role", "Choose admin or staff");
        }

        var member = await db.Users.SingleOrDefaultAsync(u => u.Id == id && u.BusinessId == business.Id, cancellationToken);
        if (member is null)
        {
            return TypedResults.NotFound();
        }

        var otherAdmin = await db.Users.AnyAsync(
            u => u.BusinessId == business.Id && u.Role == Roles.Admin && u.Id != id, cancellationToken);
        if (member.Role == Roles.Admin && change.Role == Roles.Staff && !otherAdmin)
        {
            return Invalid("role", "There must always be at least one admin");
        }

        member.Role = change.Role;
        await users.UpdateAsync(member);
        return TypedResults.NoContent();
    }

    // A fresh link for someone who hasn't joined yet, emailed to them when the admin asks
    private static async Task<Results<Ok<InviteLink>, NotFound, ValidationProblem>> NewInvite(
        Guid id, InviteRequest? request, HttpContext http, AppDbContext db, ICurrentBusiness business,
        UserManager<User> users, InviteMailer invites, CancellationToken cancellationToken)
    {
        var member = await db.Users.SingleOrDefaultAsync(u => u.Id == id && u.BusinessId == business.Id, cancellationToken);
        if (member is null)
        {
            return TypedResults.NotFound();
        }
        if (await Invites.HasJoinedAsync(users, member))
        {
            return Invalid("member", $"{member.Name} has already joined");
        }

        var link = await Invites.LinkAsync(users, member);
        var emailed = request?.Send == true && await invites.SendAsync(member, link, http, cancellationToken);
        return TypedResults.Ok(new InviteLink(link, emailed));
    }

    // Anyone but yourself, so the business always keeps an admin
    private static async Task<Results<NoContent, NotFound, ValidationProblem>> Remove(
        Guid id, ClaimsPrincipal principal, AppDbContext db, ICurrentBusiness business, UserManager<User> users,
        CancellationToken cancellationToken)
    {
        var member = await db.Users.SingleOrDefaultAsync(u => u.Id == id && u.BusinessId == business.Id, cancellationToken);
        if (member is null)
        {
            return TypedResults.NotFound();
        }
        if (users.GetUserId(principal) == member.Id.ToString())
        {
            return Invalid("member", "You can't remove yourself");
        }

        await users.DeleteAsync(member);
        return TypedResults.NoContent();
    }

    private static ValidationProblem Invalid(string field, string message) =>
        TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
}
