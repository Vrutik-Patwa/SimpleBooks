namespace SimpleBooks.Api.Common;

// "App:Url" is the address people open SimpleBooks at. Links in emails are made from it, never from
// the host a request names, which anyone can change to send someone's reset link to their own site.
public class AppSettings
{
    public string? Url { get; set; }

    public bool HasUrl => Uri.TryCreate(Url, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https";

    // pathAndQuery starts with a slash, such as "/join?email=..."
    public string Link(string pathAndQuery) => Url!.TrimEnd('/') + pathAndQuery;
}
