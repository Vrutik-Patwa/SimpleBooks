using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SimpleBooks.Api.Tests;

public class HealthTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    [Fact]
    public async Task HealthCheck_ReturnsHealthy_WhenTheDatabaseAnswers()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.UseSetting("ConnectionStrings:SimpleBooks", database.ConnectionString));
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/health", cancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync(cancellationToken));
    }

    [Fact]
    public async Task HealthCheck_ReturnsUnhealthy_WhenTheDatabaseIsDown()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        // Production, because the start-up migration in Development would fail first
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder
            .UseEnvironment("Production")
            .UseSetting("ConnectionStrings:SimpleBooks", "Host=localhost;Port=1;Username=postgres;Password=postgres"));
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/health", cancellationToken);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal("Unhealthy", await response.Content.ReadAsStringAsync(cancellationToken));
    }
}
