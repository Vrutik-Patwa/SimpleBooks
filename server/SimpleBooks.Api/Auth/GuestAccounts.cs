using Microsoft.AspNetCore.Identity;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Auth;

// Each guest gets their own copy of the sample shop and its team, deleted after a day
public class GuestAccounts(AppDbContext db, UserManager<User> users, TimeProvider clock)
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(1);

    public async Task<(User Guest, Business Business)> CreateAsync(string role, CancellationToken cancellationToken = default)
    {
        var business = DemoData.Create(IndiaTime.Today(clock));
        business.GuestUntil = clock.GetUtcNow() + Lifetime;
        db.Businesses.Add(business);

        // Emails have to be unique, so each copy's team gets its own addresses that can't receive mail
        var tag = Guid.NewGuid().ToString("N")[..8];
        var guest = Member(role == Roles.Admin ? "Guest Admin" : "Guest User", $"guest-{tag}@simplebooks.invalid", role);
        List<User> team =
        [
            guest,
            Member("Priya Nair", $"priya-{tag}@example.com", Roles.Staff),
            Member("Rahul Shah", $"rahul-{tag}@example.com", Roles.Staff),
        ];
        if (role == Roles.Staff)
        {
            team.Add(Member("Owner", $"owner-{tag}@example.com", Roles.Admin));
        }

        // Nobody in the team has a password. The guest is signed in by the caller.
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        foreach (var member in team)
        {
            var result = await users.CreateAsync(member);
            if (!result.Succeeded)
            {
                throw new InvalidOperationException(
                    $"Couldn't create guest team member {member.Email}: {string.Join(" ", result.Errors.Select(e => e.Description))}");
            }
        }
        await transaction.CommitAsync(cancellationToken);

        return (guest, business);

        User Member(string name, string email, string memberRole) =>
            new() { Name = name, UserName = email, Email = email, Role = memberRole, BusinessId = business.Id };
    }
}
