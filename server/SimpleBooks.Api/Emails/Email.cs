namespace SimpleBooks.Api.Emails;

public record Mailbox(string Name, string Address);

// One email, with a plain text version for mail apps that don't show HTML
public record Email(Mailbox To, string Subject, string Text, string Html, Mailbox? ReplyTo = null);

public interface IMailer
{
    // False when this server has nowhere to send emails
    bool CanSend { get; }

    Task SendAsync(Email email, CancellationToken cancellationToken);
}
