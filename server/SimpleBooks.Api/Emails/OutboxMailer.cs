using System.Text.RegularExpressions;

namespace SimpleBooks.Api.Emails;

// In development without an SMTP server, each email is saved to the outbox folder as a web page
// instead of being sent, so its links can still be opened
public sealed partial class OutboxMailer(IWebHostEnvironment environment, TimeProvider time, ILogger<OutboxMailer> logger)
    : IMailer
{
    public bool CanSend => true;

    public async Task SendAsync(Email email, CancellationToken cancellationToken)
    {
        var folder = Path.Combine(environment.ContentRootPath, "outbox");
        Directory.CreateDirectory(folder);
        var path = Path.Combine(
            folder, $"{time.GetLocalNow():yyyy-MM-dd-HHmmss-fff}-{NotForFileNames().Replace(email.To.Address, "_")}.html");
        await File.WriteAllTextAsync(path, email.Html, cancellationToken);
        logger.LogInformation("Saved the email to {Address}, \"{Subject}\", as {Path}", email.To.Address, email.Subject, path);
    }

    [GeneratedRegex("[^a-zA-Z0-9@._-]")]
    private static partial Regex NotForFileNames();
}
