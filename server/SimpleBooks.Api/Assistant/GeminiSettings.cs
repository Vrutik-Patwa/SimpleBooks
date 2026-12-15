namespace SimpleBooks.Api.Assistant;

// The "Gemini" settings. Without an ApiKey, the app's own rules answer instead.
public class GeminiSettings
{
    public string? ApiKey { get; set; }

    // Flash-Lite answers in a second or two, and free projects get the most requests a day with it
    public string Model { get; set; } = "gemini-3.5-flash-lite";

    // The server works out the figures beforehand, so the model needs little thinking time
    public string ThinkingLevel { get; set; } = "LOW";

    // Answers a company gets a day, by plan. "guest" is a guest's copy of the sample shop.
    public Dictionary<string, int> DailyAnswers { get; set; } = new()
    {
        ["guest"] = 10,
        ["free"] = 30,
        ["pro"] = 200,
        ["business"] = 500,
    };

    // For all companies together, to stay inside the Gemini project's own daily limit
    public int ServerDailyAnswers { get; set; } = 400;
}
