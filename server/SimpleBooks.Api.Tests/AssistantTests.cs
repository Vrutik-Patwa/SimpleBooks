using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using SimpleBooks.Api.Assistant;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Tests;

public class AssistantTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AQuestion_IsAnsweredFromTheCompanysOwnFigures()
    {
        app.Gemini.Answer = "Asha Mehta owes you the most.";
        var client = await app.GuestAsync(Roles.Admin, Token);

        var response = await client.PostAsJsonAsync("/api/assistant", new
        {
            question = "Who owes me the most?",
            history = new[]
            {
                new { from = "assistant", text = "Hi! Ask me about your business." },
                new { from = "user", text = "Hello" },
                new { from = "assistant", text = "Hello! What would you like to know?" },
            },
        }, Token);

        Assert.Equal("Asha Mehta owes you the most.", (await response.Content.ReadFromJsonAsync<Answer>(Token))!.Text);
        var sent = app.Gemini.Requests[^1];
        Assert.Equal("/v1beta/models/gemini-3.5-flash-lite:generateContent", sent.Path);
        Assert.Equal("test-key", sent.ApiKey);
        Assert.Equal(["user", "model", "user"], sent.Roles);
        Assert.Equal("Who owes me the most?", sent.LastText);
        Assert.Equal("Shree Office Supplies", sent.Facts["business"]!.GetValue<string>());
        Assert.Equal(11166m, sent.Facts["unpaidOnInvoices"]!.GetValue<decimal>());
        Assert.Equal(12, sent.Facts["lastTwelveMonths"]!.AsArray().Count);
        Assert.Contains("Reply in English.", sent.Instructions);
    }

    [Fact]
    public async Task OnlyTheSignedInCompanysFigures_AreSent()
    {
        var client = app.CreateClient();
        await client.SignUpAsync("solo@assistant.example", Token);

        await client.PostAsJsonAsync("/api/assistant", new { question = "How am I doing?" }, Token);

        var sent = app.Gemini.Requests[^1];
        Assert.Equal("Test Traders", sent.Facts["business"]!.GetValue<string>());
        Assert.Empty(sent.Facts["customers"]!.AsArray());
        Assert.Equal(0m, sent.Facts["unpaidOnInvoices"]!.GetValue<decimal>());
        Assert.DoesNotContain("Shree Office Supplies", sent.Instructions);
    }

    [Fact]
    public async Task StaffAskToo_AndGetAnswersInTheAppsLanguage()
    {
        var client = await app.GuestAsync(Roles.Staff, Token);
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/assistant")
        {
            Content = JsonContent.Create(new { question = "सबसे ज़्यादा बकाया किस पर है?" }),
        };
        request.Headers.AcceptLanguage.ParseAdd("hi");

        var response = await client.SendAsync(request, Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("Reply in Hindi", app.Gemini.Requests[^1].Instructions);
    }

    [Fact]
    public async Task Insights_ComeAsAShortList_AndAreKeptUntilTheFiguresChange()
    {
        app.Gemini.Answer = """
            {"insights":[
              {"title":"Collect overdue money","text":"₹5,030 is overdue.","tone":"bad"},
              {"title":"Steady sales","text":"Sales held up this month.","tone":"sparkly"}
            ]}
            """;
        var client = await app.GuestAsync(Roles.Admin, Token);
        var before = app.Gemini.Requests.Length;

        var first = (await client.GetFromJsonAsync<InsightList>("/api/insights", Token))!;
        var again = (await client.GetFromJsonAsync<InsightList>("/api/insights", Token))!;
        var askedFirst = app.Gemini.Requests.Length - before;
        await client.PostAsJsonAsync("/api/customers", new { name = "Naya Grahak", phone = "9876543210" }, Token);
        await client.GetFromJsonAsync<InsightList>("/api/insights", Token);

        Assert.Equal(
            [new Insight("Collect overdue money", "₹5,030 is overdue.", "bad"), new Insight("Steady sales", "Sales held up this month.", "warn")],
            first.Insights);
        Assert.Equal(first.Insights, again.Insights);
        Assert.Equal(1, askedFirst);
        Assert.Equal(before + 2, app.Gemini.Requests.Length);
        var config = app.Gemini.Requests[^1].Body["generationConfig"]!;
        Assert.Equal("application/json", config["responseMimeType"]!.GetValue<string>());
        Assert.NotNull(config["responseJsonSchema"]);
    }

    [Fact]
    public async Task AQuestion_IsNeeded_FromSomeoneSignedIn()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);

        var empty = await client.PostAsJsonAsync("/api/assistant", new { question = " " }, Token);
        var signedOut = await app.CreateClient().PostAsJsonAsync("/api/assistant", new { question = "Hello" }, Token);

        var errors = (await empty.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Ask a question"], errors["question"]);
        Assert.Equal(HttpStatusCode.Unauthorized, signedOut.StatusCode);
    }

    [Fact]
    public async Task ACompany_GetsAFewAnswersADay_AndTheServerAFewMore()
    {
        await using var factory = app.Factory.WithWebHostBuilder(builder => builder
            .UseSetting("Gemini:DailyAnswers:guest", "2")
            .UseSetting("Gemini:ServerDailyAnswers", "3"));
        var first = factory.CreateClient();
        await first.SignInAsGuestAsync(Roles.Admin, Token);
        var second = factory.CreateClient();
        await second.SignInAsGuestAsync(Roles.Admin, Token);

        var answers = new List<HttpStatusCode>();
        HttpResponseMessage? last = null;
        foreach (var client in new[] { first, first, first, second, second })
        {
            last = await client.PostAsJsonAsync("/api/assistant", new { question = "Anything overdue?" }, Token);
            answers.Add(last.StatusCode);
        }

        HttpStatusCode[] expected =
            [HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.TooManyRequests, HttpStatusCode.OK, HttpStatusCode.TooManyRequests];
        Assert.Equal(expected, answers);
        Assert.Equal("Today's AI answers are used up.", (await last!.Content.ReadFromJsonAsync<ProblemDetails>(Token))!.Detail);
    }

    [Fact]
    public async Task WithoutAKey_OrWhenGeminiFails_TheAnswerSaysSo()
    {
        var failing = new FakeGemini { Status = HttpStatusCode.InternalServerError };
        await using var noKey = app.Factory.WithWebHostBuilder(builder => builder.UseSetting("Gemini:ApiKey", ""));
        await using var down = app.Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddHttpClient<GeminiClient>().ConfigurePrimaryHttpMessageHandler(() => failing)));

        var off = await AskAsGuestAsync(noKey);
        var broken = await AskAsGuestAsync(down);

        Assert.Equal((HttpStatusCode.ServiceUnavailable, "AI answers aren't set up on this server."), off);
        Assert.Equal((HttpStatusCode.BadGateway, "The AI assistant isn't answering right now."), broken);
        Assert.Equal(2, failing.Requests.Length);
    }

    [Fact]
    public async Task ABusyGemini_IsAskedAgain()
    {
        var busy = new FakeGemini { Status = HttpStatusCode.ServiceUnavailable, Failures = 1, Answer = "Second time lucky." };
        await using var factory = app.Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddHttpClient<GeminiClient>().ConfigurePrimaryHttpMessageHandler(() => busy)));
        var client = factory.CreateClient();
        await client.SignInAsGuestAsync(Roles.Admin, Token);

        var response = await client.PostAsJsonAsync("/api/assistant", new { question = "Anything overdue?" }, Token);

        Assert.Equal("Second time lucky.", (await response.Content.ReadFromJsonAsync<Answer>(Token))!.Text);
        Assert.Equal(2, busy.Requests.Length);
    }

    private static async Task<(HttpStatusCode, string?)> AskAsGuestAsync(WebApplicationFactory<Program> factory)
    {
        var client = factory.CreateClient();
        await client.SignInAsGuestAsync(Roles.Admin, Token);
        var response = await client.PostAsJsonAsync("/api/assistant", new { question = "Anything overdue?" }, Token);
        return (response.StatusCode, (await response.Content.ReadFromJsonAsync<ProblemDetails>(Token))!.Detail);
    }
}
