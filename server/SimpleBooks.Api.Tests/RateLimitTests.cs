using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SimpleBooks.Api.Tests;

public class RateLimitTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    [Fact]
    public async Task SignInAttemptsAreLimitedPerMinute()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder
            .UseSetting("ConnectionStrings:SimpleBooks", database.ConnectionString)
            .UseSetting("RateLimits:AuthPerMinute", "3"));
        var client = factory.CreateClient();

        var statuses = new List<HttpStatusCode>();
        for (var attempt = 0; attempt < 4; attempt++)
        {
            var response = await client.PostAsJsonAsync(
                "/api/auth/signin", new { email = "nobody@example.com", password = "Wrong123" }, cancellationToken);
            statuses.Add(response.StatusCode);
        }

        HttpStatusCode[] expected =
            [HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.TooManyRequests];
        Assert.Equal(expected, statuses);
    }
}
