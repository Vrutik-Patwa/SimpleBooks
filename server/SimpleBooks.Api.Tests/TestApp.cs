using System.Net.Http.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using SimpleBooks.Api.Assistant;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Billing;
using SimpleBooks.Api.Emails;

namespace SimpleBooks.Api.Tests;

// The API running in memory on its own test database, with stand-ins for Google sign-in, sending
// emails and Gemini. Each client keeps its own sign-in cookie.
public sealed class TestApp : IAsyncLifetime
{
    public TestDatabase Database { get; } = new();

    public FakeMailer Mailer { get; } = new();

    public FakeGemini Gemini { get; } = new();

    public WebApplicationFactory<Program> Factory { get; private set; } = null!;

    public async ValueTask InitializeAsync()
    {
        await Database.InitializeAsync();
        Factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder
            .UseSetting("ConnectionStrings:SimpleBooks", Database.ConnectionString)
            // Every test request comes from the same address, which would soon hit the limit
            .UseSetting("RateLimits:AuthPerMinute", "1000")
            // Keys set up for running the app would add the real providers next to the stand-in
            .UseSetting("Authentication:Google:ClientId", "")
            .UseSetting("Authentication:X:ClientId", "")
            .UseSetting("Authentication:GitHub:ClientId", "")
            // The same goes for an SMTP server, which would send the tests' emails for real
            .UseSetting("Email:Smtp:Host", "")
            .UseSetting("App:Url", "http://app.test")
            // A Gemini key set up for running the app would otherwise reach Google, so the stand-in gets its own
            .UseSetting("Gemini:ApiKey", "test-key")
            // Stripe is off unless a test sets it up, and then answered by a stand-in
            .UseSetting("Stripe:SecretKey", "")
            .ConfigureTestServices(services =>
            {
                services
                    .AddAuthentication()
                    .AddScheme<AuthenticationSchemeOptions, FakeProviderHandler>(GoogleDefaults.AuthenticationScheme, _ => { });
                services.AddSingleton<IMailer>(Mailer);
                services.AddHttpClient<GeminiClient>().ConfigurePrimaryHttpMessageHandler(() => Gemini);
                services.AddHttpClient(BillingEndpoints.ViaStripe).ConfigurePrimaryHttpMessageHandler(() => new FakeStripe());
            }));
    }

    public HttpClient CreateClient() => Factory.CreateClient();

    // For following the sign-in with Google one redirect at a time
    public HttpClient CreateBrowser() =>
        Factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

    // Signed in as a guest, with their own copy of the sample shop
    public async Task<HttpClient> GuestAsync(string role, CancellationToken cancellationToken)
    {
        var client = CreateClient();
        await client.SignInAsGuestAsync(role, cancellationToken);
        return client;
    }

    public async ValueTask DisposeAsync()
    {
        await Factory.DisposeAsync();
        await Database.DisposeAsync();
    }
}

public static class SignInExtensions
{
    public static async Task<UserResponse> SignUpAsync(this HttpClient client, string email, CancellationToken cancellationToken) =>
        await SignedIn(
            await client.PostAsJsonAsync(
                "/api/auth/signup", new { email, password = "Secret12", businessName = "Test Traders" }, cancellationToken),
            cancellationToken);

    public static async Task<UserResponse> SignInAsGuestAsync(this HttpClient client, string role, CancellationToken cancellationToken) =>
        await SignedIn(await client.PostAsJsonAsync("/api/auth/guest", new { role }, cancellationToken), cancellationToken);

    private static async Task<UserResponse> SignedIn(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<UserResponse>(cancellationToken))!;
    }
}
