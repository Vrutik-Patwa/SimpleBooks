using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Emails;

namespace SimpleBooks.Api.Tests;

public class PasswordResetTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AForgottenPassword_IsChangedWithTheEmailedLink_Once()
    {
        await app.CreateClient().SignUpAsync("forgetful@example.com", Token);
        var browser = app.CreateClient();

        var forgot = await browser.PostAsJsonAsync("/api/auth/forgot-password", new { email = "Forgetful@Example.com" }, Token);
        var email = Assert.Single(app.Mailer.To("forgetful@example.com"));
        var (path, address, token) = FakeMailer.LinkIn(email);
        var resetFor = await browser.GetFromJsonAsync<PasswordResetFor>(
            $"/api/auth/reset-password?email={Uri.EscapeDataString(address)}&token={Uri.EscapeDataString(token)}", Token);
        var weak = await browser.PostAsJsonAsync("/api/auth/reset-password", new { email = address, token, password = "short" }, Token);
        var reset = await browser.PostAsJsonAsync("/api/auth/reset-password", new { email = address, token, password = "Fresh2026" }, Token);
        var again = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/reset-password", new { email = address, token, password = "Fresh2027" }, Token);
        var oldPassword = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signin", new { email = address, password = "Secret12" }, Token);
        var newPassword = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signin", new { email = address, password = "Fresh2026" }, Token);

        Assert.Equal(HttpStatusCode.NoContent, forgot.StatusCode);
        Assert.Equal("Reset your SimpleBooks password", email.Subject);
        Assert.Equal("/reset-password", path);
        Assert.Equal(new PasswordResetFor("Forgetful", "forgetful@example.com"), resetFor);
        var errors = (await weak.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Contains("Use at least 8 characters", errors["password"]);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await browser.GetAsync("/api/auth/me", Token)).StatusCode);
        var problem = await again.Content.ReadFromJsonAsync<ProblemDetails>(Token);
        Assert.Equal("This link has expired or was already used. Ask for a new one.", problem!.Detail);
        Assert.Equal(HttpStatusCode.Unauthorized, oldPassword.StatusCode);
        Assert.Equal(HttpStatusCode.OK, newPassword.StatusCode);
    }

    [Fact]
    public async Task AnEmailWithoutAnAccount_GetsTheSameAnswer_AndNoEmail()
    {
        var response = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/forgot-password", new { email = "nobody@example.com" }, Token);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(app.Mailer.To("nobody@example.com"));
    }

    [Fact]
    public async Task ANewPassword_EndsALockout()
    {
        await app.CreateClient().SignUpAsync("locked.out@example.com", Token);
        var client = app.CreateClient();
        for (var attempt = 0; attempt < 5; attempt++)
        {
            await client.PostAsJsonAsync("/api/auth/signin", new { email = "locked.out@example.com", password = "Wrong123" }, Token);
        }

        await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = "locked.out@example.com" }, Token);
        var (_, address, token) = FakeMailer.LinkIn(Assert.Single(app.Mailer.To("locked.out@example.com")));
        await client.PostAsJsonAsync("/api/auth/reset-password", new { email = address, token, password = "Fresh2026" }, Token);
        var signIn = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signin", new { email = "locked.out@example.com", password = "Fresh2026" }, Token);

        Assert.Equal(HttpStatusCode.OK, signIn.StatusCode);
    }

    [Fact]
    public async Task AGuestsMadeUpAddress_GetsNoEmail()
    {
        var guest = await app.CreateClient().SignInAsGuestAsync(Roles.Admin, Token);

        var response = await app.CreateClient().PostAsJsonAsync("/api/auth/forgot-password", new { email = guest.Email }, Token);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(app.Mailer.To(guest.Email));
    }

    [Fact]
    public async Task TheEmail_IsInTheAppsLanguage()
    {
        await app.CreateClient().SignUpAsync("hindi.reader@example.com", Token);
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/forgot-password")
        {
            Content = JsonContent.Create(new { email = "hindi.reader@example.com" }),
        };
        request.Headers.AcceptLanguage.ParseAdd("hi");

        await app.CreateClient().SendAsync(request, Token);

        var email = Assert.Single(app.Mailer.To("hindi.reader@example.com"));
        Assert.Equal("अपना SimpleBooks पासवर्ड बदलें", email.Subject);
        Assert.Contains("नमस्ते Hindi Reader,", email.Text);
    }

    [Fact]
    public async Task AnAccount_GetsAFewResetEmailsAnHour_AtMost()
    {
        await using var factory = app.Factory.WithWebHostBuilder(builder => builder.UseSetting("RateLimits:ResetEmailsPerHour", "2"));
        await factory.CreateClient().SignUpAsync("impatient@example.com", Token);

        var answers = new List<HttpStatusCode>();
        for (var attempt = 0; attempt < 3; attempt++)
        {
            var response = await factory.CreateClient().PostAsJsonAsync(
                "/api/auth/forgot-password", new { email = "impatient@example.com" }, Token);
            answers.Add(response.StatusCode);
        }

        Assert.All(answers, answer => Assert.Equal(HttpStatusCode.NoContent, answer));
        Assert.Equal(2, app.Mailer.To("impatient@example.com").Length);
    }

    [Fact]
    public async Task ResettingByEmail_SaysWhenItCant()
    {
        await app.CreateClient().SignUpAsync("unlucky@example.com", Token);

        var off = await AskWith(new FakeMailer { CanSend = false });
        var down = await AskWith(new FakeMailer { Fails = true });

        Assert.Equal(
            (HttpStatusCode.ServiceUnavailable, "Resetting passwords by email isn't set up on this server yet."), off);
        Assert.Equal((HttpStatusCode.ServiceUnavailable, "Couldn't send the email. Try again in a few minutes."), down);
    }

    private async Task<(HttpStatusCode, string?)> AskWith(FakeMailer mailer)
    {
        await using var factory = app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton<IMailer>(mailer)));
        var response = await factory.CreateClient().PostAsJsonAsync(
            "/api/auth/forgot-password", new { email = "unlucky@example.com" }, Token);
        return (response.StatusCode, (await response.Content.ReadFromJsonAsync<ProblemDetails>(Token))!.Detail);
    }
}
