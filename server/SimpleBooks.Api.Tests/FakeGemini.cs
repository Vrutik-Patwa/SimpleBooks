using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace SimpleBooks.Api.Tests;

// Stands in for Google's Gemini API. Keeps each request, and replies with Answer, unless Status
// says otherwise for the first Failures requests.
public sealed class FakeGemini : HttpMessageHandler
{
    private readonly ConcurrentQueue<GeminiRequest> requests = new();

    public string Answer { get; set; } = "Your figures look fine.";

    public HttpStatusCode Status { get; init; } = HttpStatusCode.OK;

    public int Failures { get; init; } = int.MaxValue;

    public GeminiRequest[] Requests => requests.ToArray();

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        requests.Enqueue(new GeminiRequest(
            request.RequestUri!.AbsolutePath,
            request.Headers.GetValues("x-goog-api-key").Single(),
            JsonNode.Parse(await request.Content!.ReadAsStringAsync(cancellationToken))!));
        if (Status != HttpStatusCode.OK && requests.Count <= Failures)
        {
            return new HttpResponseMessage(Status) { Content = new StringContent("""{"error":{"message":"Something broke"}}""") };
        }

        var reply = new
        {
            candidates = new[] { new { content = new { role = "model", parts = new[] { new { text = Answer } } }, finishReason = "STOP" } },
        };
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(reply) };
    }
}

public record GeminiRequest(string Path, string ApiKey, JsonNode Body)
{
    public string Instructions => Body["systemInstruction"]!["parts"]![0]!["text"]!.GetValue<string>();

    // The business data, which ends the instructions
    public JsonNode Facts => JsonNode.Parse(Instructions[(Instructions.IndexOf("as JSON:", StringComparison.Ordinal) + 8)..])!;

    public string[] Roles => Body["contents"]!.AsArray().Select(turn => turn!["role"]!.GetValue<string>()).ToArray();

    public string LastText => Body["contents"]!.AsArray()[^1]!["parts"]![0]!["text"]!.GetValue<string>();
}
