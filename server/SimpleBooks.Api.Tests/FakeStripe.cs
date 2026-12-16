using System.Collections.Concurrent;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Primitives;

namespace SimpleBooks.Api.Tests;

// Stands in for Stripe's API. Keeps each request, and answers for customers, Checkout and billing
// sessions, and whatever subscriptions a test sets up.
public sealed class FakeStripe : HttpMessageHandler
{
    public const string WebhookSecret = "whsec_test";

    private readonly ConcurrentQueue<StripeRequest> requests = new();
    private readonly ConcurrentDictionary<string, string> subscriptions = new();

    public StripeRequest[] Requests => requests.ToArray();

    // Each business is its own customer in Stripe
    public static string CustomerFor(Guid business) => $"cus_{business:N}";

    public void Subscription(string id, string status, string price, Guid business) =>
        subscriptions[id] = $$$"""
            {"id":"{{{id}}}","object":"subscription","customer":"{{{CustomerFor(business)}}}","status":"{{{status}}}",
             "metadata":{"business":"{{{business}}}"},
             "items":{"object":"list","data":[{"id":"si_{{{id}}}","object":"subscription_item","price":{"id":"{{{price}}}","object":"price"}}]}}
            """;

    // What Stripe sends to the webhook, signed with secret as Stripe signs it
    public static HttpRequestMessage Webhook(string type, string payload, string secret = WebhookSecret)
    {
        var json = $$$"""{"id":"evt_test","object":"event","api_version":"2020-08-27","created":1700000000,"type":"{{{type}}}","data":{"object":{{{payload}}}}}""";
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var signature = Convert.ToHexStringLower(
            HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes($"{timestamp}.{json}")));
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/billing/webhook")
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        };
        request.Headers.Add("Stripe-Signature", $"t={timestamp},v1={signature}");
        return request;
    }

    public static HttpRequestMessage CheckoutCompleted(string subscription, Guid business, string secret = WebhookSecret) =>
        Webhook(
            "checkout.session.completed",
            $$"""{"id":"cs_test","object":"checkout.session","mode":"subscription","subscription":"{{subscription}}","client_reference_id":"{{business}}"}""",
            secret);

    public static HttpRequestMessage SubscriptionChanged(string type, string subscription) =>
        Webhook(type, $$"""{"id":"{{subscription}}","object":"subscription"}""");

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var path = request.RequestUri!.AbsolutePath;
        var body = request.Content is null ? "" : await request.Content.ReadAsStringAsync(cancellationToken);
        var form = QueryHelpers.ParseQuery(body);
        requests.Enqueue(new StripeRequest(request.Method.Method, path, form));

        var json = (request.Method.Method, path) switch
        {
            ("POST", "/v1/customers") =>
                $$"""{"id":"{{CustomerFor(Guid.Parse(form["metadata[business]"].ToString()))}}","object":"customer"}""",
            ("POST", "/v1/checkout/sessions") =>
                """{"id":"cs_test","object":"checkout.session","mode":"subscription","url":"https://checkout.stripe.com/c/pay/cs_test"}""",
            ("POST", "/v1/billing_portal/sessions") =>
                """{"id":"bps_test","object":"billing_portal.session","url":"https://billing.stripe.com/p/session/test"}""",
            ("GET", _) when path.StartsWith("/v1/subscriptions/", StringComparison.Ordinal) =>
                subscriptions.GetValueOrDefault(path["/v1/subscriptions/".Length..]),
            _ => null,
        };
        return json is null
            ? new HttpResponseMessage(HttpStatusCode.NotFound)
            {
                Content = new StringContent(
                    """{"error":{"type":"invalid_request_error","message":"No such thing"}}""", Encoding.UTF8, "application/json"),
            }
            : new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
    }
}

// Form holds what was sent, such as line_items[0][price]
public record StripeRequest(string Method, string Path, Dictionary<string, StringValues> Form);
