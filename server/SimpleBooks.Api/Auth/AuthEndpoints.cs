using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Auth;

// The person signing up becomes the admin of a new company. Without a name, theirs comes from the email.
public record SignUpRequest(string Email, string Password, string? BusinessName, string? Name = null, string? Phone = null);

public record SignInRequest(string Email, string Password, bool Remember = true);

public record GuestRequest(string Role);

// What an invite link shows before the new staff member chooses a password
public record Invitation(string Name, string Email, string BusinessName);

public record JoinRequest(string? Email, string? Token, string? Password);

public record UserResponse(Guid Id, string Name, string Email, string Role, bool Guest, BusinessSummary Business)
{
    public static UserResponse From(User user, Business business) =>
        new(user.Id, user.Name, user.Email ?? "", user.Role, business.GuestUntil is not null,
            new BusinessSummary(business.Id, business.Name));
}

public record BusinessSummary(Guid Id, string Name);

public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var auth = app.MapGroup("/api/auth");
        auth.MapPost("/signup", SignUp).RequireRateLimiting(RateLimits.Auth);
        auth.MapPost("/signin", SignIn).RequireRateLimiting(RateLimits.Auth);
        auth.MapPost("/guest", Guest).RequireRateLimiting(RateLimits.Auth);
        auth.MapGet("/join", CheckInvite).RequireRateLimiting(RateLimits.Auth);
        auth.MapPost("/join", Join).RequireRateLimiting(RateLimits.Auth);
        auth.MapPost("/signout", SignOut);
        auth.MapGet("/me", Me).RequireAuthorization();
    }

    private static async Task<Results<Ok<UserResponse>, ValidationProblem>> SignUp(
        SignUpRequest request, AppDbContext db, UserManager<User> users, SignInManager<User> signIn)
    {
        var check = new Validation();
        var email = check.EmailAddress("email", request.Email);
        var businessName = check.Name("businessName", request.BusinessName, "Company name is required");
        var name = string.IsNullOrWhiteSpace(request.Name) ? Accounts.NameFromEmail(email) : request.Name.Trim();
        if (name.Length > 200)
        {
            check.Add("name", "200 characters at most");
        }
        var phone = check.OptionalPhone("phone", request.Phone);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        var business = new Business { Name = businessName, Phone = phone };
        db.Businesses.Add(business);
        var user = new User { Name = name, UserName = email, Email = email, Role = Roles.Admin, BusinessId = business.Id };

        // Saves the company together with its first admin, or neither when a check fails
        var result = await users.CreateAsync(user, request.Password ?? "");
        if (!result.Succeeded)
        {
            return TypedResults.ValidationProblem(Accounts.Errors(result));
        }

        await signIn.SignInAsync(user, isPersistent: true);
        return TypedResults.Ok(UserResponse.From(user, business));
    }

    private static async Task<Results<Ok<UserResponse>, ProblemHttpResult>> SignIn(
        SignInRequest request, AppDbContext db, UserManager<User> users, SignInManager<User> signIn)
    {
        var user = await users.FindByEmailAsync((request.Email ?? "").Trim());
        if (user is null)
        {
            return WrongEmailOrPassword();
        }

        var result = await signIn.PasswordSignInAsync(user, request.Password ?? "", request.Remember, lockoutOnFailure: true);
        if (result.IsLockedOut)
        {
            return TypedResults.Problem(
                detail: $"Too many wrong passwords. Try again in {Passwords.Lockout.TotalMinutes} minutes.",
                statusCode: StatusCodes.Status429TooManyRequests);
        }
        if (!result.Succeeded)
        {
            return WrongEmailOrPassword();
        }

        var business = await db.Businesses.SingleAsync(b => b.Id == user.BusinessId);
        return TypedResults.Ok(UserResponse.From(user, business));
    }

    private static async Task<Results<Ok<UserResponse>, ValidationProblem>> Guest(
        GuestRequest request, GuestAccounts guests, SignInManager<User> signIn, CancellationToken cancellationToken)
    {
        if (!Roles.IsValid(request.Role))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["role"] = ["Choose admin or staff"] });
        }

        var (guest, business) = await guests.CreateAsync(request.Role, cancellationToken);
        await signIn.SignInAsync(guest, isPersistent: false);
        return TypedResults.Ok(UserResponse.From(guest, business));
    }

    private static async Task<Results<Ok<Invitation>, ProblemHttpResult>> CheckInvite(
        string? email, string? token, AppDbContext db, UserManager<User> users)
    {
        var member = await Invites.FindAsync(users, email, token);
        if (member is null)
        {
            return Invites.Expired();
        }

        var business = await db.Businesses.SingleAsync(b => b.Id == member.BusinessId);
        return TypedResults.Ok(new Invitation(member.Name, member.Email!, business.Name));
    }

    // The new staff member chooses a password, which also ends the link
    private static async Task<Results<Ok<UserResponse>, ValidationProblem, ProblemHttpResult>> Join(
        JoinRequest request, AppDbContext db, UserManager<User> users, SignInManager<User> signIn)
    {
        var member = await Invites.FindAsync(users, request.Email, request.Token);
        if (member is null)
        {
            return Invites.Expired();
        }

        var result = await users.AddPasswordAsync(member, request.Password ?? "");
        if (!result.Succeeded)
        {
            return TypedResults.ValidationProblem(Accounts.Errors(result));
        }

        await signIn.SignInAsync(member, isPersistent: true);
        var business = await db.Businesses.SingleAsync(b => b.Id == member.BusinessId);
        return TypedResults.Ok(UserResponse.From(member, business));
    }

    private static async Task<NoContent> SignOut(SignInManager<User> signIn)
    {
        await signIn.SignOutAsync();
        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<UserResponse>, UnauthorizedHttpResult>> Me(
        ClaimsPrincipal principal, AppDbContext db, UserManager<User> users)
    {
        // Null when a guest's copy was deleted, or the user removed, while they were still signed in
        var user = await users.GetUserAsync(principal);
        if (user is null)
        {
            return TypedResults.Unauthorized();
        }

        var business = await db.Businesses.SingleAsync(b => b.Id == user.BusinessId);
        return TypedResults.Ok(UserResponse.From(user, business));
    }

    // The same answer for an unknown email, so nobody can find out who has an account
    private static ProblemHttpResult WrongEmailOrPassword() =>
        TypedResults.Problem(detail: "Wrong email or password", statusCode: StatusCodes.Status401Unauthorized);
}
