using MimeKit;
using SimpleBooks.Api.Common;

namespace SimpleBooks.Api.Emails;

public static class EmailSetup
{
    // Through SMTP once Email:Smtp:Host is set. Until then development saves emails to the outbox
    // folder, and anywhere else nothing can be sent: invite links are only shared by hand, and
    // passwords can't be reset.
    public static void AddEmails(this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        var smtp = !string.IsNullOrEmpty(configuration["Email:Smtp:Host"]);
        var canSend = smtp || environment.IsDevelopment();

        services.AddOptions<EmailSettings>()
            .Bind(configuration.GetSection("Email"))
            .Validate(
                settings => !smtp || (settings.From is not null && MailboxAddress.TryParse(settings.From, out _)),
                "Set Email__From to the address emails come from, such as \"SimpleBooks <no-reply@example.com>\".")
            .ValidateOnStart();
        services.AddOptions<AppSettings>()
            .Bind(configuration.GetSection("App"))
            .Validate(
                app => !canSend || app.HasUrl,
                "Set App__Url to the address people open SimpleBooks at, such as https://books.example.com. Links in emails go there.")
            .ValidateOnStart();

        if (smtp)
        {
            services.AddSingleton<IMailer, SmtpMailer>();
        }
        else if (environment.IsDevelopment())
        {
            services.AddSingleton<IMailer, OutboxMailer>();
        }
        else
        {
            services.AddSingleton<IMailer, NoMailer>();
        }
        services.AddSingleton<EmailQuota>();
    }
}

public sealed class NoMailer : IMailer
{
    public bool CanSend => false;

    public Task SendAsync(Email email, CancellationToken cancellationToken) =>
        throw new InvalidOperationException("Emails aren't set up on this server.");
}
