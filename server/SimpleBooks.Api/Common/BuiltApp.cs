using Microsoft.AspNetCore.StaticFiles;

namespace SimpleBooks.Api.Common;

// Once deployed, the server also serves the app's built pages, from wwwroot, so the app and its API
// share one address and the sign-in cookie. In development Vite serves them instead.
public static class BuiltApp
{
    // Vite names its files after their contents, so they can be kept a year. index.html is fetched
    // again every time, so a new deploy shows up straight away.
    private static readonly StaticFileOptions Files = new()
    {
        OnPrepareResponse = context => context.Context.Response.Headers.CacheControl =
            context.Context.Request.Path.StartsWithSegments("/assets") ? "public, max-age=31536000, immutable" : "no-cache",
    };

    public static void UseBuiltApp(this WebApplication app)
    {
        app.UseDefaultFiles();
        app.UseStaticFiles(Files);
    }

    // Any other page someone opens is the app's to show, except under /api, where it's an address the
    // API doesn't have. Only for GET, so these never stand in for a POST that an endpoint turned down.
    public static void MapBuiltApp(this WebApplication app)
    {
        var opening = new HttpMethodMetadata([HttpMethods.Get, HttpMethods.Head]);
        app.MapFallback("/api/{**path}", () => Results.NotFound()).WithMetadata(opening);
        app.MapFallbackToFile("index.html", Files).WithMetadata(opening);
    }
}
