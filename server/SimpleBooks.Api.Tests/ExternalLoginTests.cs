using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.WebUtilities;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Tests;

// Signing in with Google, through the stand-in in TestApp. X and GitHub work the same way.
// The last test uses the real X sign-in for what happens when someone comes back from it.
public class ExternalLoginTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task OnlyProvidersThatAreSetUp_AreOffered()
    {
        var client = app.CreateClient();

        var providers = (await client.GetFromJsonAsync<string[]>("/api/auth/providers", Token))!;
        var x = await app.CreateBrowser().GetAsync("/api/auth/external/x", Token);
        var unknown = await app.CreateBrowser().GetAsync("/api/auth/external/myspace", Token);

        Assert.Equal(["google"], providers);
        Assert.Equal(HttpStatusCode.NotFound, x.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
    }

    [Fact]
    public async Task ANewUser_NamesTheirCompany_AndBecomesItsAdmin()
    {
        var browser = app.CreateBrowser();

        var next = await SignInWithGoogleAsync(browser, "g-100", "Neha Jain", "neha.jain@gmail.com");
        var pending = await browser.GetFromJsonAsync<ExternalAccount>("/api/auth/external/pending", Token);
        var withoutCompany = await browser.PostAsJsonAsync("/api/auth/external/complete", new { }, Token);
        var complete = await browser.PostAsJsonAsync("/api/auth/external/complete", new { businessName = "Jain Stationers" }, Token);

        Assert.Equal("/signup/company", next);
        Assert.Equal(new ExternalAccount("google", "Neha Jain", "neha.jain@gmail.com"), pending);
        var errors = (await withoutCompany.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Company name is required"], errors["businessName"]);
        var user = (await complete.Content.ReadFromJsonAsync<UserResponse>(Token))!;
        Assert.Equal(("Neha Jain", "neha.jain@gmail.com", Roles.Admin), (user.Name, user.Email, user.Role));
        Assert.Equal("Jain Stationers", user.Business.Name);
        Assert.Equal(HttpStatusCode.OK, (await browser.GetAsync("/api/auth/me", Token)).StatusCode);
    }

    [Fact]
    public async Task SomeoneWhoSignedUpThisWay_GoesStraightIn()
    {
        var first = app.CreateBrowser();
        await SignInWithGoogleAsync(first, "g-200", "Ravi Shah", "ravi.shah@gmail.com");
        var account = await first.PostAsJsonAsync("/api/auth/external/complete", new { businessName = "Shah Traders" }, Token);
        var user = (await account.Content.ReadFromJsonAsync<UserResponse>(Token))!;
        var later = app.CreateBrowser();

        var next = await SignInWithGoogleAsync(later, "g-200", "Ravi Shah", "ravi.shah@gmail.com");

        Assert.Equal("/home", next);
        Assert.Equal(user.Id, (await later.GetFromJsonAsync<UserResponse>("/api/auth/me", Token))!.Id);
    }

    [Fact]
    public async Task AnAccountWithAPassword_IsNotJoinedToGoogleBySharingItsEmail()
    {
        await app.CreateClient().SignUpAsync("taken@example.com", Token);
        var browser = app.CreateBrowser();

        var next = await SignInWithGoogleAsync(browser, "g-300", "Not The Owner", "taken@example.com");

        Assert.Equal("/signin?error=email-taken", next);
        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.GetAsync("/api/auth/me", Token)).StatusCode);
    }

    [Fact]
    public async Task WhenTheProviderSharesNoEmail_TheNewUserGivesOne()
    {
        var browser = app.CreateBrowser();
        await SignInWithGoogleAsync(browser, "g-400", "Kabir Das", email: null);

        var withoutEmail = await browser.PostAsJsonAsync("/api/auth/external/complete", new { businessName = "Kabir Kirana" }, Token);
        var withEmail = await browser.PostAsJsonAsync(
            "/api/auth/external/complete", new { businessName = "Kabir Kirana", email = "kabir@example.com" }, Token);

        var errors = (await withoutEmail.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Email is required"], errors["email"]);
        Assert.Equal("kabir@example.com", (await withEmail.Content.ReadFromJsonAsync<UserResponse>(Token))!.Email);
    }

    [Fact]
    public async Task FinishingWithoutTheProvidersSay_IsRefused()
    {
        var response = await app.CreateBrowser().PostAsJsonAsync(
            "/api/auth/external/complete", new { businessName = "Sneaky Traders", email = "sneaky@example.com" }, Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(Token);
        Assert.Equal("That sign-in took too long. Start again from the sign-in page.", problem!.Detail);
    }

    [Fact]
    public async Task CancellingAtTheProvider_OrAnErrorFromIt_EndsBackOnSignIn()
    {
        // Made-up keys are enough, since nothing here calls X
        await using var factory = app.Factory.WithWebHostBuilder(builder => builder
            .UseSetting("Authentication:X:ClientId", "test-client")
            .UseSetting("Authentication:X:ClientSecret", "test-secret"));
        // The cookie that ties X's answer to this browser is only sent over https
        var browser = factory.CreateClient(
            new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri("https://localhost") });

        var toX = await browser.GetAsync("/api/auth/external/x", Token);
        var query = QueryHelpers.ParseQuery(toX.Headers.Location!.Query);
        var cancelled = await browser.GetAsync(
            $"/api/auth/callback/x?state={Uri.EscapeDataString(query["state"]!)}&error=access_denied", Token);
        var broken = await browser.GetAsync("/api/auth/callback/x?state=made-up", Token);

        Assert.Equal("https://localhost/api/auth/callback/x", query["redirect_uri"]);
        Assert.Equal("/signin", cancelled.Headers.Location!.OriginalString);
        Assert.Equal("/signin?error=external", broken.Headers.Location!.OriginalString);
    }

    // To the provider and back. Returns where the server sends the browser next.
    private static async Task<string> SignInWithGoogleAsync(HttpClient browser, string key, string name, string? email)
    {
        var query = $"key={key}&name={Uri.EscapeDataString(name)}" + (email is null ? "" : $"&email={Uri.EscapeDataString(email)}");
        var toProvider = await browser.GetAsync($"/api/auth/external/google?{query}", Token);
        Assert.Equal(HttpStatusCode.Redirect, toProvider.StatusCode);
        var back = await browser.GetAsync(toProvider.Headers.Location, Token);
        Assert.Equal(HttpStatusCode.Redirect, back.StatusCode);
        return back.Headers.Location!.OriginalString;
    }
}
