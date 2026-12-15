using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace SimpleBooks.Api.Assistant;

// Role is "user" or "model", as Gemini names them
public record ChatMessage(string Role, string Text);

public class GeminiException(string message) : Exception(message);

// Google's Gemini API over HTTP. The key stays on the server.
public sealed class GeminiClient(
    HttpClient http, IOptions<GeminiSettings> options, TimeProvider clock, ILogger<GeminiClient> logger)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public bool IsSetUp => !string.IsNullOrEmpty(options.Value.ApiKey);

    // The reply's text. Given a JSON schema, the reply is JSON that follows it.
    public async Task<string> GenerateAsync(
        string instructions, IEnumerable<ChatMessage> conversation, object? schema, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var body = new
        {
            systemInstruction = new { parts = new[] { new { text = instructions } } },
            contents = conversation.Select(message => new { role = message.Role, parts = new[] { new { text = message.Text } } }),
            generationConfig = new
            {
                maxOutputTokens = 1024,
                thinkingConfig = new { thinkingLevel = settings.ThinkingLevel },
                responseMimeType = schema is null ? null : "application/json",
                responseJsonSchema = schema,
            },
        };

        // Gemini is too busy to answer now and then, which passes, so it gets a second try a moment later
        for (var attempt = 1; ; attempt++)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, $"v1beta/models/{settings.Model}:generateContent")
            {
                Content = JsonContent.Create(body, options: Json),
            };
            request.Headers.Add("x-goog-api-key", settings.ApiKey);

            using var response = await http.SendAsync(request, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                return await TextOfAsync(response, cancellationToken);
            }

            logger.LogWarning(
                "Gemini answered {Status}: {Problem}",
                (int)response.StatusCode, await response.Content.ReadAsStringAsync(cancellationToken));
            if (attempt == 2 || (int)response.StatusCode is not (500 or 503 or 504))
            {
                throw new GeminiException($"Gemini answered {(int)response.StatusCode}");
            }
            await Task.Delay(TimeSpan.FromSeconds(1), clock, cancellationToken);
        }
    }

    private static async Task<string> TextOfAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var reply = await response.Content.ReadFromJsonAsync<GenerateReply>(Json, cancellationToken);
        var candidate = reply?.Candidates?.FirstOrDefault();
        var text = string.Concat(candidate?.Content?.Parts?.Where(part => part.Thought != true).Select(part => part.Text) ?? []);
        if (string.IsNullOrWhiteSpace(text))
        {
            throw new GeminiException($"Gemini gave no answer ({candidate?.FinishReason ?? "no candidates"})");
        }
        return text.Trim();
    }

    private record GenerateReply(List<Candidate>? Candidates);

    private record Candidate(Content? Content, string? FinishReason);

    private record Content(List<Part>? Parts);

    private record Part(string? Text, bool? Thought);
}
