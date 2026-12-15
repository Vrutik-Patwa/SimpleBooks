using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.WebUtilities;
using SimpleBooks.Api.Emails;

namespace SimpleBooks.Api.Tests;

// Keeps emails instead of sending them, for tests to read
public sealed partial class FakeMailer : IMailer
{
    private readonly ConcurrentQueue<Email> sent = new();

    public bool CanSend { get; init; } = true;

    // Like an SMTP server that's down
    public bool Fails { get; init; }

    public Task SendAsync(Email email, CancellationToken cancellationToken)
    {
        if (Fails)
        {
            throw new IOException("The SMTP server isn't answering");
        }
        sent.Enqueue(email);
        return Task.CompletedTask;
    }

    public Email[] To(string address) => sent.Where(email => email.To.Address == address).ToArray();

    // The link in an email, such as http://app.test/join?email=...&token=...
    public static (string Path, string Email, string Token) LinkIn(Email email)
    {
        var link = new Uri(Link().Match(email.Text).Value);
        var query = QueryHelpers.ParseQuery(link.Query);
        return (link.AbsolutePath, query["email"].ToString(), query["token"].ToString());
    }

    [GeneratedRegex(@"http://app\.test/\S+")]
    private static partial Regex Link();
}
