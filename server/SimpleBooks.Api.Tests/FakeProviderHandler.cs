using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace SimpleBooks.Api.Tests;

// Stands in for Google. It says yes straight away, for the person in the query string
// (?key=...&name=...&email=...), the way Google would after its own sign-in page.
public class FakeProviderHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync() =>
        Task.FromResult(AuthenticateResult.NoResult());

    protected override async Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Request.Query["key"].ToString()),
            new(ClaimTypes.Name, Request.Query["name"].ToString()),
        };
        if (!string.IsNullOrEmpty(Request.Query["email"]))
        {
            claims.Add(new Claim(ClaimTypes.Email, Request.Query["email"].ToString()));
        }

        var person = new ClaimsPrincipal(new ClaimsIdentity(claims, Scheme.Name));
        await Context.SignInAsync(IdentityConstants.ExternalScheme, person, properties);
        Response.Redirect(properties.RedirectUri!);
    }
}
