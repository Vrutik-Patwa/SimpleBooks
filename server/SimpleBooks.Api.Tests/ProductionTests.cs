using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using SimpleBooks.Api.Data;

namespace SimpleBooks.Api.Tests;

// What running on a host such as Render relies on
public class ProductionTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public void TheDatabase_CanBeGivenAsAPostgresAddress()
    {
        var address = new NpgsqlConnectionStringBuilder(ConnectionStrings.ForNpgsql("postgres://books:p%40ss@dpg-abc-a/books_db"));

        Assert.Equal(("dpg-abc-a", 5432, "books_db", "books", "p@ss"), (address.Host, address.Port, address.Database, address.Username, address.Password));
        Assert.Equal("Host=localhost;Database=books", ConnectionStrings.ForNpgsql("Host=localhost;Database=books"));
    }

    [Fact]
    public async Task TheKeysForCookiesAndLinks_AreKeptInTheDatabase()
    {
        await app.CreateClient().SignUpAsync("keys@production.example", Token);

        await using var scope = app.Factory.Services.CreateAsyncScope();
        Assert.True(await scope.ServiceProvider.GetRequiredService<AppDbContext>().DataProtectionKeys.AnyAsync(Token));
    }

    [Fact]
    public async Task AnAddressTheApiDoesntHave_IsNotFound()
    {
        var response = await app.CreateClient().GetAsync("/api/nothing-here", Token);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task BehindRendersProxy_EachVisitorGetsTheirOwnLimit_AndTheCookieIsSecure()
    {
        await using var factory = app.Factory.WithWebHostBuilder(builder => builder
            .UseSetting("Proxy:ClientIpHeader", "CF-Connecting-IP")
            .UseSetting("RateLimits:AuthPerMinute", "2"));
        var client = factory.CreateClient();

        var first = new List<HttpStatusCode>();
        for (var attempt = 0; attempt < 3; attempt++)
        {
            first.Add((await client.SendAsync(SignIn("203.0.113.1"), Token)).StatusCode);
        }
        var second = await client.SendAsync(SignIn("203.0.113.2"), Token);
        var signUp = new HttpRequestMessage(HttpMethod.Post, "/api/auth/signup")
        {
            Content = JsonContent.Create(new { email = "secure@production.example", password = "Secret12", businessName = "Secure Traders" }),
        };
        signUp.Headers.Add("CF-Connecting-IP", "203.0.113.3");
        signUp.Headers.Add("X-Forwarded-Proto", "https");
        var signedUp = await client.SendAsync(signUp, Token);

        HttpStatusCode[] expected = [HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.TooManyRequests];
        Assert.Equal(expected, first);
        Assert.Equal(HttpStatusCode.Unauthorized, second.StatusCode);
        Assert.Contains("secure", signedUp.Headers.GetValues("Set-Cookie").Single(), StringComparison.OrdinalIgnoreCase);
    }

    private static HttpRequestMessage SignIn(string visitor)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/signin")
        {
            Content = JsonContent.Create(new { email = "nobody@production.example", password = "Wrong123" }),
        };
        request.Headers.Add("CF-Connecting-IP", visitor);
        return request;
    }
}
