using System.Threading.RateLimiting;

namespace SimpleBooks.Api.Emails;

// How many invite emails a company, and password reset emails an account, can send an hour, so
// nobody can use SimpleBooks to flood someone's inbox. Kept in memory, so a restart starts afresh.
public sealed class EmailQuota : IDisposable
{
    private readonly PartitionedRateLimiter<string> limiter;

    public EmailQuota(IConfiguration configuration)
    {
        var invites = configuration.GetValue("RateLimits:InviteEmailsPerHour", 20);
        var resets = configuration.GetValue("RateLimits:ResetEmailsPerHour", 5);
        limiter = PartitionedRateLimiter.Create<string, string>(key => RateLimitPartition.GetFixedWindowLimiter(
            key,
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = key.StartsWith("invite:") ? invites : resets,
                Window = TimeSpan.FromHours(1),
            }));
    }

    public bool TryTakeInvite(Guid businessId) => TryTake($"invite:{businessId}");

    public bool TryTakeReset(Guid userId) => TryTake($"reset:{userId}");

    private bool TryTake(string key)
    {
        using var lease = limiter.AttemptAcquire(key);
        return lease.IsAcquired;
    }

    public void Dispose() => limiter.Dispose();
}
