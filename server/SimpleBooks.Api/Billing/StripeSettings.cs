namespace SimpleBooks.Api.Billing;

// The "Stripe" settings. Once they're in, paid plans are bought through Stripe Checkout and
// change only when Stripe's signed webhooks say a subscription did.
public class StripeSettings
{
    public string? SecretKey { get; set; }

    public string? WebhookSecret { get; set; }

    // Stripe's price ids by plan and period, such as Prices:pro:monthly = price_1Qx...
    public Dictionary<string, Dictionary<string, string>> Prices { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    public bool IsSetUp =>
        !string.IsNullOrEmpty(SecretKey)
        && !string.IsNullOrEmpty(WebhookSecret)
        && Prices.Values.Any(periods => periods.Values.Any(price => !string.IsNullOrEmpty(price)));

    public string? PriceFor(string plan, string period) =>
        Prices.GetValueOrDefault(plan)?.GetValueOrDefault(period) is { Length: > 0 } price ? price : null;

    // For a subscription changed in Stripe, whichever price it's on now
    public (string Plan, string Period)? PlanFor(string price) =>
        Prices
            .SelectMany(plan => plan.Value.Select(period => (Plan: plan.Key, Period: period.Key, Price: period.Value)))
            .Where(entry => entry.Price == price)
            .Select(entry => ((string, string)?)(entry.Plan.ToLowerInvariant(), entry.Period.ToLowerInvariant()))
            .FirstOrDefault();
}
