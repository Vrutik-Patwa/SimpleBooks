using Microsoft.Extensions.Options;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Assistant;

// The Gemini answers each company, and the whole server, has had today in India. Kept in memory,
// so a restart starts the day afresh.
public sealed class AnswerQuota(TimeProvider clock, IOptions<GeminiSettings> options)
{
    private const string Server = "server";

    private readonly Lock gate = new();
    private readonly Dictionary<string, int> used = [];
    private DateOnly day;

    public bool TryTake(Business business)
    {
        var settings = options.Value;
        var limit = settings.DailyAnswers.GetValueOrDefault(business.GuestUntil is null ? business.Plan : "guest");
        var key = business.Id.ToString();
        lock (gate)
        {
            var today = IndiaTime.Today(clock);
            if (today != day)
            {
                used.Clear();
                day = today;
            }

            var theirs = used.GetValueOrDefault(key);
            var everyone = used.GetValueOrDefault(Server);
            if (theirs >= limit || everyone >= settings.ServerDailyAnswers)
            {
                return false;
            }
            used[key] = theirs + 1;
            used[Server] = everyone + 1;
            return true;
        }
    }
}
