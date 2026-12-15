using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;

namespace SimpleBooks.Api.Emails;

// Sends through an email service's SMTP server, such as Brevo's, Resend's, Amazon SES's or Gmail's
public sealed class SmtpMailer(IOptions<EmailSettings> options) : IMailer
{
    public bool CanSend => true;

    public async Task SendAsync(Email email, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var message = new MimeMessage();
        message.From.Add(MailboxAddress.Parse(settings.From!));
        message.To.Add(new MailboxAddress(email.To.Name, email.To.Address));
        if (email.ReplyTo is { } replyTo)
        {
            message.ReplyTo.Add(new MailboxAddress(replyTo.Name, replyTo.Address));
        }
        message.Subject = email.Subject;
        message.Body = new BodyBuilder { TextBody = email.Text, HtmlBody = email.Html }.ToMessageBody();

        using var client = new SmtpClient { Timeout = (int)TimeSpan.FromSeconds(20).TotalMilliseconds };
        await client.ConnectAsync(settings.Smtp.Host!, settings.Smtp.Port, Security(settings.Smtp), cancellationToken);
        if (!string.IsNullOrEmpty(settings.Smtp.Username))
        {
            await client.AuthenticateAsync(settings.Smtp.Username, settings.Smtp.Password ?? "", cancellationToken);
        }
        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(quit: true, cancellationToken);
    }

    // Port 465 is encrypted from the start, and other ports have to switch to encryption before the
    // password is sent. Test inboxes on this computer usually have no encryption at all.
    private static SecureSocketOptions Security(SmtpSettings smtp) =>
        smtp.Port == 465 ? SecureSocketOptions.SslOnConnect
        : smtp.Host is "localhost" or "127.0.0.1" ? SecureSocketOptions.StartTlsWhenAvailable
        : SecureSocketOptions.StartTls;
}
