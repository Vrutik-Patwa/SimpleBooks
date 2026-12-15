namespace SimpleBooks.Api.Common;

// The app sends the language it's showing with every request, as Accept-Language
public static class Languages
{
    public static bool IsHindi(HttpRequest request) =>
        request.GetTypedHeaders().AcceptLanguage
            .OrderByDescending(language => language.Quality ?? 1)
            .FirstOrDefault()?.Value.Value?.StartsWith("hi", StringComparison.OrdinalIgnoreCase) == true;
}
