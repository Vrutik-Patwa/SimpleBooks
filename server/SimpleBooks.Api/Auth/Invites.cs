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

// An admin adds a staff member without a password and shares a link, and the staff member
// chooses their own. A link works once, for a week.
public static class Invites
{
    public const string TokenProvider = "Invite";
    private const string Purpose = "join";

    public static readonly TimeSpan Lifespan = TimeSpan.FromDays(7);

    // The app's page for joining, which the app turns into a full address
    public static async Task<string> LinkAsync(UserManager<User> users, User member)
    {
        var token = await users.GenerateUserTokenAsync(member, TokenProvider, Purpose);
        return $"/join?email={Uri.EscapeDataString(member.Email!)}&token={Uri.EscapeDataString(token)}";
    }

    public static async Task<bool> HasJoinedAsync(UserManager<User> users, User member) =>
        await users.HasPasswordAsync(member) || (await users.GetLoginsAsync(member)).Count > 0;

    // The member the link is for, while it's still good and they haven't joined yet
    public static async Task<User?> FindAsync(UserManager<User> users, string? email, string? token)
    {
        if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(token))
        {
            return null;
        }
        var member = await users.FindByEmailAsync(email);
        if (member is null || await HasJoinedAsync(users, member))
        {
            return null;
        }
        return await users.VerifyUserTokenAsync(member, TokenProvider, Purpose, token) ? member : null;
    }

    public static ProblemHttpResult Expired() =>
        TypedResults.Problem(
            detail: "This invite link has expired or was already used. Ask your admin for a new one.",
            statusCode: StatusCodes.Status400BadRequest);
}

// Tokens for invite links. Choosing a password changes the security stamp, which ends the link.
public class InviteTokenProvider(
    IDataProtectionProvider dataProtectionProvider,
    IOptions<InviteTokenProviderOptions> options,
    ILogger<DataProtectorTokenProvider<User>> logger)
    : DataProtectorTokenProvider<User>(dataProtectionProvider, options, logger);

public class InviteTokenProviderOptions : DataProtectionTokenProviderOptions
{
    public InviteTokenProviderOptions()
    {
        Name = Invites.TokenProvider;
        TokenLifespan = Invites.Lifespan;
    }
}

// Emails an invite link from the admin who made it. Never from a guest's company: anyone trying the
// app is a guest admin, and mustn't be able to email strangers.
public sealed class InviteMailer(
    AppDbContext db, UserManager<User> users, IMailer mailer, EmailQuota quota, IOptions<AppSettings> settings,
    ILogger<InviteMailer> logger)
{
    // False when it wasn't sent, so the admin knows to share the link themselves
    public async Task<bool> SendAsync(User member, string link, HttpContext http, CancellationToken cancellationToken)
    {
        var business = await db.Businesses.SingleAsync(b => b.Id == member.BusinessId, cancellationToken);
        if (!mailer.CanSend || business.GuestUntil is not null || !quota.TryTakeInvite(business.Id))
        {
            return false;
        }

        var admin = (await users.GetUserAsync(http.User))!;
        try
        {
            await mailer.SendAsync(
                EmailTemplates.Invite(
                    new Mailbox(member.Name, member.Email!), new Mailbox(admin.Name, admin.Email!), business.Name,
                    settings.Value.Link(link), Invites.Lifespan, Languages.IsHindi(http.Request)),
                cancellationToken);
            return true;
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogError(exception, "Couldn't send an invite email to {Email}", member.Email);
            return false;
        }
    }
}
