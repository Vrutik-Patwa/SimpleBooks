using AspNet.Security.OAuth.GitHub;
using AspNet.Security.OAuth.Twitter;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Identity;

namespace SimpleBooks.Api.Auth;

// Signing in with Google, X or GitHub. Each one is on once its app's client id and secret are in
// the settings, such as Authentication:Google:ClientId and Authentication:Google:ClientSecret.
// Each provider sends people back to /api/auth/callback/{name}, which has to be set in its app.
public static class ExternalProviders
{
    // The name the app uses for each one, and its authentication scheme
    public static readonly IReadOnlyDictionary<string, string> Schemes = new Dictionary<string, string>
    {
        ["google"] = GoogleDefaults.AuthenticationScheme,
        ["x"] = TwitterAuthenticationDefaults.AuthenticationScheme,
        ["github"] = GitHubAuthenticationDefaults.AuthenticationScheme,
    };

    public static void AddExternalProviders(this AuthenticationBuilder authentication, IConfiguration configuration)
    {
        if (Keys(configuration, "Google") is { } google)
        {
            authentication.AddGoogle(options =>
            {
                (options.ClientId, options.ClientSecret) = google;
                ReturnToApp(options, "google");
            });
        }
        if (Keys(configuration, "X") is { } x)
        {
            authentication.AddTwitter(options =>
            {
                (options.ClientId, options.ClientSecret) = x;
                ReturnToApp(options, "x");
            });
        }
        if (Keys(configuration, "GitHub") is { } github)
        {
            authentication.AddGitHub(options =>
            {
                (options.ClientId, options.ClientSecret) = github;
                options.Scope.Add("user:email");
                ReturnToApp(options, "github");
            });
        }
    }

    public static string NameOf(string scheme) => Schemes.First(p => p.Value == scheme).Key;

    private static (string Id, string Secret)? Keys(IConfiguration configuration, string provider)
    {
        var section = configuration.GetSection($"Authentication:{provider}");
        var (id, secret) = (section["ClientId"], section["ClientSecret"]);
        return string.IsNullOrEmpty(id) || string.IsNullOrEmpty(secret) ? null : (id, secret);
    }

    // Without these events, cancelling on the provider's page or an error coming back from it
    // would end on an error page instead of back in the app
    private static void ReturnToApp(RemoteAuthenticationOptions options, string name)
    {
        options.SignInScheme = IdentityConstants.ExternalScheme;
        options.CallbackPath = $"/api/auth/callback/{name}";
        options.Events.OnAccessDenied = context => RedirectTo(context, "/signin");
        options.Events.OnRemoteFailure = context => RedirectTo(context, "/signin?error=external");
    }

    private static Task RedirectTo(HandleRequestContext<RemoteAuthenticationOptions> context, string path)
    {
        context.Response.Redirect(path);
        context.HandleResponse();
        return Task.CompletedTask;
    }
}
