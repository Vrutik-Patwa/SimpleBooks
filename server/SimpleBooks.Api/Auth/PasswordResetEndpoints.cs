using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Emails;

namespace SimpleBooks.Api.Auth;

public record ForgotPasswordRequest(string? Email);

// Who a reset link is for, shown before they choose the new password
public record PasswordResetFor(string Name, string Email);

public record ResetPasswordRequest(string? Email, string? Token, string? Password);

// "Forgot password?" emails a link for choosing a new password, which works once, for two hours
public static class PasswordResetEndpoints
{
    public const string TokenProvider = "PasswordReset";

    public static readonly TimeSpan LinkLifespan = TimeSpan.FromHours(2);

    public static void MapPasswordResetEndpoints(this IEndpointRouteBuilder app)
    {
        var auth = app.MapGroup("/api/auth");
        auth.MapPost("/forgot-password", Forgot).RequireRateLimiting(RateLimits.Auth);
        auth.MapGet("/reset-password", Check).RequireRateLimiting(RateLimits.Auth);
        auth.MapPost("/reset-password", Reset).RequireRateLimiting(RateLimits.Auth);
    }

    // The same answer whether or not the email has an account. Guests' addresses are made up, and an
    // account gets a few of these emails an hour at most.
    private static async Task<Results<NoContent, ValidationProblem, ProblemHttpResult>> Forgot(
        ForgotPasswordRequest request, HttpRequest http, AppDbContext db, UserManager<User> users, IMailer mailer,
        EmailQuota quota, IOptions<AppSettings> settings, ILoggerFactory loggers, CancellationToken cancellationToken)
    {
        if (!mailer.CanSend)
        {
            return TypedResults.Problem(
                detail: "Resetting passwords by email isn't set up on this server yet.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        var check = new Validation();
        var email = check.EmailAddress("email", request.Email);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        var user = await users.FindByEmailAsync(email);
        if (user is null
            || await db.Businesses.AnyAsync(b => b.Id == user.BusinessId && b.GuestUntil != null, cancellationToken)
            || !quota.TryTakeReset(user.Id))
        {
            return TypedResults.NoContent();
        }

        var token = await users.GeneratePasswordResetTokenAsync(user);
        var link = settings.Value.Link(
            $"/reset-password?email={Uri.EscapeDataString(email)}&token={Uri.EscapeDataString(token)}");
        try
        {
            await mailer.SendAsync(
                EmailTemplates.PasswordReset(new Mailbox(user.Name, email), link, LinkLifespan, Languages.IsHindi(http)),
                cancellationToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            loggers.CreateLogger(typeof(PasswordResetEndpoints))
                .LogError(exception, "Couldn't send a password reset email to {Email}", email);
            return TypedResults.Problem(
                detail: "Couldn't send the email. Try again in a few minutes.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<PasswordResetFor>, ProblemHttpResult>> Check(
        string? email, string? token, UserManager<User> users)
    {
        var user = await FindAsync(users, email, token);
        return user is null ? Expired() : TypedResults.Ok(new PasswordResetFor(user.Name, user.Email!));
    }

    // The new password also ends a lockout from wrong passwords, and signs the account out everywhere
    // else within a minute
    private static async Task<Results<Ok<UserResponse>, ValidationProblem, ProblemHttpResult>> Reset(
        ResetPasswordRequest request, AppDbContext db, UserManager<User> users, SignInManager<User> signIn)
    {
        var user = string.IsNullOrEmpty(request.Email) ? null : await users.FindByEmailAsync(request.Email);
        if (user is null || string.IsNullOrEmpty(request.Token))
        {
            return Expired();
        }

        var result = await users.ResetPasswordAsync(user, request.Token, request.Password ?? "");
        if (!result.Succeeded)
        {
            return result.Errors.Any(error => error.Code == nameof(IdentityErrorDescriber.InvalidToken))
                ? Expired()
                : TypedResults.ValidationProblem(Accounts.Errors(result));
        }

        await users.SetLockoutEndDateAsync(user, null);
        await users.ResetAccessFailedCountAsync(user);
        await signIn.SignInAsync(user, isPersistent: true);
        var business = await db.Businesses.SingleAsync(b => b.Id == user.BusinessId);
        return TypedResults.Ok(UserResponse.From(user, business));
    }

    private static async Task<User?> FindAsync(UserManager<User> users, string? email, string? token)
    {
        if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(token))
        {
            return null;
        }
        var user = await users.FindByEmailAsync(email);
        return user is not null && await users.VerifyUserTokenAsync(
            user, users.Options.Tokens.PasswordResetTokenProvider, UserManager<User>.ResetPasswordTokenPurpose, token)
            ? user
            : null;
    }

    private static ProblemHttpResult Expired() =>
        TypedResults.Problem(
            detail: "This link has expired or was already used. Ask for a new one.",
            statusCode: StatusCodes.Status400BadRequest);
}

// Tokens for reset links. The new password changes the security stamp, which ends the link.
public class PasswordResetTokenProvider(
    IDataProtectionProvider dataProtectionProvider,
    IOptions<PasswordResetTokenProviderOptions> options,
    ILogger<DataProtectorTokenProvider<User>> logger)
    : DataProtectorTokenProvider<User>(dataProtectionProvider, options, logger);

public class PasswordResetTokenProviderOptions : DataProtectionTokenProviderOptions
{
    public PasswordResetTokenProviderOptions()
    {
        Name = PasswordResetEndpoints.TokenProvider;
        TokenLifespan = PasswordResetEndpoints.LinkLifespan;
    }
}
