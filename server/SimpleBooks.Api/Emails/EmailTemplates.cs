using System.Net;

namespace SimpleBooks.Api.Emails;

// The emails SimpleBooks sends, in English or Hindi like the app. Names are HTML-encoded, since
// anyone can type them.
public static class EmailTemplates
{
    public static Email PasswordReset(Mailbox to, string link, TimeSpan lifespan, bool hindi)
    {
        var hours = lifespan.TotalHours;
        return hindi
            ? Write(to, hindi, "अपना SimpleBooks पासवर्ड बदलें", $"नमस्ते {to.Name},",
                [
                    $"आपके SimpleBooks अकाउंट, {to.Address}, का पासवर्ड बदलने का अनुरोध मिला है।",
                    $"नीचे दिए बटन से नया पासवर्ड चुनें। यह लिंक {hours} घंटे के अंदर, एक बार चलेगा।",
                ],
                "नया पासवर्ड चुनें", link,
                "अगर यह अनुरोध आपने नहीं किया, तो इस ईमेल को अनदेखा करें। आपका पासवर्ड नहीं बदलेगा।")
            : Write(to, hindi, "Reset your SimpleBooks password", $"Hi {to.Name},",
                [
                    $"We got a request to reset the password for your SimpleBooks account, {to.Address}.",
                    $"Choose a new password with the button below. The link works once, within {hours} hours.",
                ],
                "Choose a new password", link,
                "If you didn't ask for this, ignore this email. Your password stays the same.");
    }

    // Replies go to the admin who sent it
    public static Email Invite(Mailbox to, Mailbox admin, string business, string link, TimeSpan lifespan, bool hindi)
    {
        var days = lifespan.TotalDays;
        var email = hindi
            ? Write(to, hindi, $"SimpleBooks पर {business} से जुड़ें", $"नमस्ते {to.Name},",
                [
                    $"{admin.Name} ने आपको SimpleBooks पर {business} में जोड़ा है।",
                    $"जुड़ने के लिए पासवर्ड चुनें। यह लिंक {days} दिन के अंदर, एक बार चलेगा।",
                ],
                $"{business} से जुड़ें", link,
                $"कोई सवाल हो तो इस ईमेल का जवाब दें, वह {admin.Name} तक पहुँचेगा। अगर आपको इसकी उम्मीद नहीं थी, तो इसे अनदेखा करें।")
            : Write(to, hindi, $"Join {business} on SimpleBooks", $"Hi {to.Name},",
                [
                    $"{admin.Name} added you to {business} on SimpleBooks.",
                    $"Choose a password to join. The link works once, within {days} days.",
                ],
                $"Join {business}", link,
                $"Questions? Reply to this email to reach {admin.Name}. If you weren't expecting it, ignore it.");
        return email with { ReplyTo = admin };
    }

    private static Email Write(
        Mailbox to, bool hindi, string subject, string greeting, string[] paragraphs, string button, string link,
        string footnote)
    {
        var fallback = hindi ? "अगर बटन काम न करे, तो यह लिंक खोलें:" : "If the button doesn't work, open this link:";
        var text = string.Join("\n\n", [greeting, .. paragraphs, $"{button}: {link}", footnote]);
        var body = string.Concat(paragraphs.Select(Paragraph));
        var html = $"""
            <!DOCTYPE html>
            <html lang="{(hindi ? "hi" : "en")}">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width">
            <title>{Encode(subject)}</title>
            </head>
            <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
            <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
            <p style="margin:0 0 24px;font-size:18px;font-weight:bold;color:#4f46e5">SimpleBooks</p>
            {Paragraph(greeting)}
            {body}
            <p style="margin:24px 0"><a href="{Encode(link)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">{Encode(button)}</a></p>
            <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#64748b">{Encode(fallback)} <a href="{Encode(link)}" style="color:#4f46e5;word-break:break-all">{Encode(link)}</a></p>
            <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b">{Encode(footnote)}</p>
            </div>
            </body>
            </html>
            """;
        return new Email(to, subject, text, html);
    }

    private static string Paragraph(string text) =>
        $"""<p style="margin:0 0 16px;font-size:15px;line-height:1.6">{Encode(text)}</p>""";

    private static string Encode(string text) => WebUtility.HtmlEncode(text);
}
