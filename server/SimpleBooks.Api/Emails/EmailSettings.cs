namespace SimpleBooks.Api.Emails;

// The "Email" settings. Emails go out through an SMTP server, which every email service offers.
public class EmailSettings
{
    // Such as "SimpleBooks <no-reply@example.com>", at an address the email service lets you send from
    public string? From { get; set; }

    public SmtpSettings Smtp { get; set; } = new();
}

public class SmtpSettings
{
    public string? Host { get; set; }

    public int Port { get; set; } = 587;

    public string? Username { get; set; }

    public string? Password { get; set; }
}
