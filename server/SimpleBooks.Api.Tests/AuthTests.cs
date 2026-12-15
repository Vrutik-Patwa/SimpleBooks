using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Tests;

public class AuthTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task SignUp_CreatesABusinessAndSignsYouInAsItsAdmin()
    {
        var client = app.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/auth/signup",
            new { email = "Asha.Mehta@Example.com", password = "Secret12", businessName = "Mehta Traders", phone = "98765 43210" },
            Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var user = (await response.Content.ReadFromJsonAsync<UserResponse>(Token))!;
        Assert.Equal("Asha Mehta", user.Name);
        Assert.Equal("asha.mehta@example.com", user.Email);
        Assert.Equal(Roles.Admin, user.Role);
        Assert.False(user.Guest);
        Assert.Equal("Mehta Traders", user.Business.Name);
        var me = await client.GetFromJsonAsync<UserResponse>("/api/auth/me", Token);
        Assert.Equal(user.Id, me!.Id);
    }

    [Fact]
    public async Task SignUp_RejectsAnEmailThatAlreadyHasAnAccount()
    {
        await app.CreateClient().SignUpAsync("ravi@example.com", Token);

        var response = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signup", new { email = "RAVI@example.com", password = "Secret12", businessName = "Ravi Stores" }, Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token);
        Assert.Equal(["An account with this email already exists. Sign in instead."], problem!.Errors["email"]);
    }

    [Fact]
    public async Task SignUp_ChecksTheEmailCompanyAndPassword()
    {
        var response = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signup", new { email = "not-an-email", password = "short" }, Token);
        var weak = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signup", new { email = "weak@example.com", password = "short", businessName = "Weak Traders" }, Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token);
        Assert.Equal(["Enter a valid email address"], problem!.Errors["email"]);
        Assert.Equal(["Company name is required"], problem.Errors["businessName"]);
        var weakProblem = await weak.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token);
        Assert.Equal(
            ["Use at least 8 characters", "Add a capital letter, a small letter and a number"],
            weakProblem!.Errors["password"]);
    }

    [Fact]
    public async Task SignIn_WithTheRightPassword_StartsASession()
    {
        var account = await app.CreateClient().SignUpAsync("meera@example.com", Token);
        var client = app.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/auth/signin", new { email = "Meera@Example.com", password = "Secret12" }, Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var me = await client.GetFromJsonAsync<UserResponse>("/api/auth/me", Token);
        Assert.Equal(account.Id, me!.Id);
    }

    [Fact]
    public async Task SignIn_AnswersTheSameForAWrongPasswordAndAnUnknownEmail()
    {
        await app.CreateClient().SignUpAsync("kiran@example.com", Token);

        var wrongPassword = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signin", new { email = "kiran@example.com", password = "Wrong123" }, Token);
        var unknownEmail = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signin", new { email = "nobody@example.com", password = "Wrong123" }, Token);

        foreach (var response in new[] { wrongPassword, unknownEmail })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(Token);
            Assert.Equal("Wrong email or password", problem!.Detail);
        }
    }

    [Fact]
    public async Task SignIn_LocksTheAccountAfterFiveWrongPasswords()
    {
        await app.CreateClient().SignUpAsync("locked@example.com", Token);
        var client = app.CreateClient();
        for (var attempt = 0; attempt < 5; attempt++)
        {
            await client.PostAsJsonAsync("/api/auth/signin", new { email = "locked@example.com", password = "Wrong123" }, Token);
        }

        var response = await client.PostAsJsonAsync(
            "/api/auth/signin", new { email = "locked@example.com", password = "Secret12" }, Token);

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(Token);
        Assert.Equal("Too many wrong passwords. Try again in 5 minutes.", problem!.Detail);
    }

    [Fact]
    public async Task SignOut_EndsTheSession()
    {
        var client = app.CreateClient();
        await client.SignUpAsync("leaving@example.com", Token);

        var response = await client.PostAsync("/api/auth/signout", null, Token);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me", Token)).StatusCode);
    }

    [Fact]
    public async Task Me_AnswersUnauthorized_WhenNobodyIsSignedIn()
    {
        var response = await app.CreateClient().GetAsync("/api/auth/me", Token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
