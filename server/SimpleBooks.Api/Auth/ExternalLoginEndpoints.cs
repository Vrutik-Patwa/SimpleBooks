using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Auth;

// Who the provider says is signing in, for the page where a new user names their company
public record ExternalAccount(string Provider, string? Name, string? Email);

// Email is only read when the provider didn't share one
public record ExternalSignUpRequest(string? BusinessName, string? Email = null, string? Phone = null);

public static class ExternalLoginEndpoints
{
    public static void MapExternalLoginEndpoints(this IEndpointRouteBuilder app)
    {
        var external = app.MapGroup("/api/auth");
        external.MapGet("/providers", Providers);
        external.MapGet("/external/{provider}", Start).RequireRateLimiting(RateLimits.Auth);
        external.MapGet("/external/done", Done);
        external.MapGet("/external/pending", Pending);
        external.MapPost("/external/complete", Complete).RequireRateLimiting(RateLimits.Auth);
    }

    // The providers set up on this server, by the names the app uses
    private static async Task<Ok<string[]>> Providers(IAuthenticationSchemeProvider schemes)
    {
        var available = (await schemes.GetAllSchemesAsync()).Select(s => s.Name).ToHashSet();
        return TypedResults.Ok(ExternalProviders.Schemes.Where(p => available.Contains(p.Value)).Select(p => p.Key).ToArray());
    }

    // The browser comes here from the sign-in page, goes to the provider, and comes back to Done
    private static async Task<IResult> Start(
        string provider, IAuthenticationSchemeProvider schemes, SignInManager<User> signIn)
    {
        if (!ExternalProviders.Schemes.TryGetValue(provider, out var scheme) || await schemes.GetSchemeAsync(scheme) is null)
        {
            return TypedResults.NotFound();
        }
        var properties = signIn.ConfigureExternalAuthenticationProperties(scheme, "/api/auth/external/done");
        return TypedResults.Challenge(properties, [scheme]);
    }

    // Someone who has signed in this way before goes into the app. Someone new names their company first.
    private static async Task<RedirectHttpResult> Done(
        HttpContext http, SignInManager<User> signIn, UserManager<User> users)
    {
        var info = await signIn.GetExternalLoginInfoAsync();
        if (info is null)
        {
            return TypedResults.Redirect("/signin?error=external");
        }

        var result = await signIn.ExternalLoginSignInAsync(info.LoginProvider, info.ProviderKey, isPersistent: true, bypassTwoFactor: true);
        if (result.Succeeded)
        {
            await http.SignOutAsync(IdentityConstants.ExternalScheme);
            return TypedResults.Redirect("/home");
        }
        if (result.IsLockedOut)
        {
            return TypedResults.Redirect("/signin?error=locked");
        }

        // An existing account isn't joined to another site automatically, or anyone who set up that
        // email somewhere else could get into it
        var email = info.Principal.FindFirstValue(ClaimTypes.Email);
        if (email is not null && await users.FindByEmailAsync(email) is not null)
        {
            await http.SignOutAsync(IdentityConstants.ExternalScheme);
            return TypedResults.Redirect("/signin?error=email-taken");
        }
        return TypedResults.Redirect("/signup/company");
    }

    private static async Task<Results<Ok<ExternalAccount>, NotFound>> Pending(SignInManager<User> signIn)
    {
        var info = await signIn.GetExternalLoginInfoAsync();
        return info is null
            ? TypedResults.NotFound()
            : TypedResults.Ok(new ExternalAccount(
                ExternalProviders.NameOf(info.LoginProvider), NameOf(info.Principal), info.Principal.FindFirstValue(ClaimTypes.Email)));
    }

    // Makes the company, with this person as its admin, and remembers which provider they use
    private static async Task<Results<Ok<UserResponse>, ValidationProblem, ProblemHttpResult>> Complete(
        ExternalSignUpRequest request, HttpContext http, AppDbContext db, UserManager<User> users,
        SignInManager<User> signIn)
    {
        var info = await signIn.GetExternalLoginInfoAsync();
        if (info is null)
        {
            return TypedResults.Problem(
                detail: "That sign-in took too long. Start again from the sign-in page.",
                statusCode: StatusCodes.Status400BadRequest);
        }

        var check = new Validation();
        var businessName = check.Name("businessName", request.BusinessName, "Company name is required");
        var email = check.EmailAddress("email", info.Principal.FindFirstValue(ClaimTypes.Email) ?? request.Email);
        var phone = check.OptionalPhone("phone", request.Phone);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        await using var transaction = await db.Database.BeginTransactionAsync();
        var business = new Business { Name = businessName, Phone = phone };
        db.Businesses.Add(business);
        var user = new User
        {
            Name = NameOf(info.Principal) ?? Accounts.NameFromEmail(email),
            UserName = email,
            Email = email,
            Role = Roles.Admin,
            BusinessId = business.Id,
        };
        var created = await users.CreateAsync(user);
        if (!created.Succeeded)
        {
            return TypedResults.ValidationProblem(Accounts.Errors(created));
        }
        await users.AddLoginAsync(user, info);
        await transaction.CommitAsync();

        await http.SignOutAsync(IdentityConstants.ExternalScheme);
        await signIn.SignInAsync(user, isPersistent: true);
        return TypedResults.Ok(UserResponse.From(user, business));
    }

    // GitHub and X put the username in Name, and the person's own name in a claim of their own
    private static string? NameOf(ClaimsPrincipal principal) =>
        new[] { "urn:github:name", "urn:twitter:name", ClaimTypes.Name }
            .Select(principal.FindFirstValue)
            .FirstOrDefault(name => !string.IsNullOrWhiteSpace(name));
}
