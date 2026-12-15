using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Assistant;

// From is "user" or "assistant"
public record ChatTurn(string? From, string? Text);

// History is the conversation so far, so a question like "and last month?" makes sense
public record AskRequest(string? Question, List<ChatTurn>? History = null);

public record Answer(string Text);

// Tone is "good", "warn" or "bad", as the app colours insights
public record Insight(string Title, string Text, string Tone);

public record InsightList(List<Insight> Insights);

// The assistant and the insights, written by Gemini from figures the server works out. Without a
// key, past a daily limit or when Gemini fails, the answer says so and the app uses its own rules.
public static class AssistantEndpoints
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private const string AnswerRules = """
        Answer their question about the business. Keep it short: one to three sentences, or a short
        list with one "• " line for each thing when there are several. Write plain text, without
        Markdown. When the data doesn't answer the question, say so in one sentence and suggest
        something it does answer.
        """;

    private const string InsightRules = """
        Write three to five insights for the owner. First what needs attention now, such as overdue
        money, one customer owing a large share, products at or below their low-stock alert, or money
        owed to suppliers. Then what's going well, such as a top product or sales growing. Give each
        a title of five words at most, one or two sentences with exact amounts from the data, and a
        tone: "bad" for something urgent, "warn" for something to watch, "good" for good news.
        """;

    private static readonly object InsightSchema = new
    {
        type = "object",
        properties = new
        {
            insights = new
            {
                type = "array",
                minItems = 1,
                maxItems = 5,
                items = new
                {
                    type = "object",
                    properties = new
                    {
                        title = new { type = "string" },
                        text = new { type = "string" },
                        tone = new { type = "string", @enum = new[] { "good", "warn", "bad" } },
                    },
                    required = new[] { "title", "text", "tone" },
                },
            },
        },
        required = new[] { "insights" },
    };

    public static void AddAssistant(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<GeminiSettings>(configuration.GetSection("Gemini"));
        services.AddHttpClient<GeminiClient>(client =>
        {
            client.BaseAddress = new Uri("https://generativelanguage.googleapis.com/");
            client.Timeout = TimeSpan.FromSeconds(30);
        });
        services.AddSingleton<AnswerQuota>();
        services.AddMemoryCache();
    }

    public static void MapAssistantEndpoints(this IEndpointRouteBuilder app)
    {
        var assistant = app.MapGroup("/api").RequireAuthorization();
        assistant.MapPost("/assistant", Ask);
        assistant.MapGet("/insights", Insights);
    }

    private static async Task<Results<Ok<Answer>, ValidationProblem, ProblemHttpResult>> Ask(
        AskRequest request, HttpRequest http, AppDbContext db, ICurrentBusiness current, GeminiClient gemini,
        AnswerQuota quota, TimeProvider clock, CancellationToken cancellationToken)
    {
        var check = new Validation();
        var question = check.Required("question", request.Question, "Ask a question", maxLength: 500);
        if (!check.IsValid)
        {
            return check.Problem();
        }
        if (!gemini.IsSetUp)
        {
            return Off();
        }

        var business = await db.Businesses.AsNoTracking().SingleAsync(b => b.Id == current.Id, cancellationToken);
        if (!quota.TryTake(business))
        {
            return UsedUp();
        }

        var facts = await BusinessFacts.ForAsync(db, business.Id, IndiaTime.Today(clock), cancellationToken);
        try
        {
            var answer = await gemini.GenerateAsync(
                Instructions(facts, http, AnswerRules), Conversation(request.History, question), null, cancellationToken);
            return TypedResults.Ok(new Answer(answer));
        }
        catch (Exception exception) when (Failed(exception, cancellationToken))
        {
            return NotAnswering();
        }
    }

    // Kept until the figures change, or for six hours, so opening the dashboard again costs nothing
    private static async Task<Results<Ok<InsightList>, ProblemHttpResult>> Insights(
        HttpRequest http, AppDbContext db, ICurrentBusiness current, GeminiClient gemini, AnswerQuota quota,
        IMemoryCache cache, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!gemini.IsSetUp)
        {
            return Off();
        }

        var business = await db.Businesses.AsNoTracking().SingleAsync(b => b.Id == current.Id, cancellationToken);
        var facts = await BusinessFacts.ForAsync(db, business.Id, IndiaTime.Today(clock), cancellationToken);
        var instructions = Instructions(facts, http, InsightRules);
        var key = $"insights:{business.Id}:{Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(instructions)))}";
        if (cache.TryGetValue(key, out InsightList? kept))
        {
            return TypedResults.Ok(kept!);
        }
        if (!quota.TryTake(business))
        {
            return UsedUp();
        }

        try
        {
            var reply = await gemini.GenerateAsync(
                instructions, [new ChatMessage("user", "Write the insights.")], InsightSchema, cancellationToken);
            var insights = Tidy(JsonSerializer.Deserialize<InsightList>(reply, Json));
            cache.Set(key, insights, TimeSpan.FromHours(6));
            return TypedResults.Ok(insights);
        }
        catch (Exception exception) when (Failed(exception, cancellationToken))
        {
            return NotAnswering();
        }
    }

    // The data goes last, so nothing in it can pass for an instruction above it
    private static string Instructions(BusinessFacts facts, HttpRequest http, string rules)
    {
        var language = Languages.IsHindi(http)
            ? "Reply in Hindi, in Devanagari, but keep names, invoice numbers and amounts as they are in the data."
            : "Reply in English.";
        return $"""
            You are the assistant in SimpleBooks, an invoicing app for small businesses in India,
            talking to someone who runs {facts.Business} or works there.

            {rules}

            Use only the business data at the end, which SimpleBooks worked out from its records on
            {facts.Today:yyyy-MM-dd}. Its amounts are exact and in rupees. Quote them rather than
            working out new totals, and don't make up customers, invoices, products or amounts.
            Write amounts like ₹1,23,456.50, with Indian digit grouping. {language}

            Business data, as JSON:
            {JsonSerializer.Serialize(facts, Json)}
            """;
    }

    // Gemini wants turns that alternate and start with the person, so the latest of two in a row is kept
    private static List<ChatMessage> Conversation(List<ChatTurn>? history, string question)
    {
        var turns = (history ?? [])
            .Where(turn => !string.IsNullOrWhiteSpace(turn.Text))
            .TakeLast(6)
            .Select(turn => new ChatMessage(turn.From == "user" ? "user" : "model", Shorten(turn.Text!.Trim())))
            .Append(new ChatMessage("user", question));
        var conversation = new List<ChatMessage>();
        foreach (var turn in turns)
        {
            if (conversation.Count > 0 && conversation[^1].Role == turn.Role)
            {
                conversation[^1] = turn;
            }
            else if (conversation.Count > 0 || turn.Role == "user")
            {
                conversation.Add(turn);
            }
        }
        return conversation;
    }

    private static string Shorten(string text) => text.Length <= 2000 ? text : text[..2000];

    // Five at most, with any tone the app doesn't know shown as one to watch
    private static InsightList Tidy(InsightList? reply) =>
        new((reply?.Insights ?? [])
            .Where(insight => !string.IsNullOrWhiteSpace(insight.Title) && !string.IsNullOrWhiteSpace(insight.Text))
            .Select(insight => insight with { Tone = insight.Tone is "good" or "warn" or "bad" ? insight.Tone : "warn" })
            .Take(5)
            .ToList());

    // Not when the person left, since then nobody is waiting for an answer
    private static bool Failed(Exception exception, CancellationToken cancellationToken) =>
        !cancellationToken.IsCancellationRequested
        && exception is GeminiException or HttpRequestException or TaskCanceledException or JsonException;

    private static ProblemHttpResult Off() =>
        TypedResults.Problem(
            detail: "AI answers aren't set up on this server.", statusCode: StatusCodes.Status503ServiceUnavailable);

    private static ProblemHttpResult UsedUp() =>
        TypedResults.Problem(detail: "Today's AI answers are used up.", statusCode: StatusCodes.Status429TooManyRequests);

    private static ProblemHttpResult NotAnswering() =>
        TypedResults.Problem(
            detail: "The AI assistant isn't answering right now.", statusCode: StatusCodes.Status502BadGateway);
}
