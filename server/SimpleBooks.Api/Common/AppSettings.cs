namespace SimpleBooks.Api.Common;

// "App:Url" is the address people open SimpleBooks at. Links in emails and back from Stripe are made
// from it, never from the host a request names, which anyone can change to send someone's reset link
// to their own site.
public class AppSettings
{
    public string? Url { get; set; }

    public bool HasUrl => Uri.TryCreate(Url, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https";

    // pathAndQuery starts with a slash, such as "/join?email=..."
    public string Link(string pathAndQuery) => Url!.TrimEnd('/') + pathAndQuery;
}

public static class AppSettingsSetup
{
    // Render gives each web service its address, which serves until a domain of your own is set as App:Url
    public static void AddAppSettings(this IServiceCollection services, IConfiguration configuration) =>
        services.AddOptions<AppSettings>()
            .Bind(configuration.GetSection("App"))
            .PostConfigure(app => app.Url = string.IsNullOrEmpty(app.Url) ? configuration["RENDER_EXTERNAL_URL"] : app.Url)
            .Validate(
                app => app.HasUrl,
                "Set App__Url to the address people open SimpleBooks at, such as https://books.example.com. Links in emails and back from Stripe go there.")
            .ValidateOnStart();
}
