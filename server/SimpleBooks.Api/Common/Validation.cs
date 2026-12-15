using System.Net.Mail;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Http.HttpResults;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Common;

// Collects field errors for a validation problem response, with the messages the app's forms use.
// The checks return the cleaned-up value, such as trimmed text or an upper-case GSTIN.
public sealed partial class Validation
{
    private readonly Dictionary<string, List<string>> errors;
    private readonly string prefix;
    private readonly bool isPart;
    private int ownErrors;

    public Validation() : this([], "", isPart: false)
    {
    }

    private Validation(Dictionary<string, List<string>> errors, string prefix, bool isPart)
    {
        this.errors = errors;
        this.prefix = prefix;
        this.isPart = isPart;
    }

    // A part reports only its own errors, and adds them under its path, such as "customers[2].phone"
    public bool IsValid => isPart ? ownErrors == 0 : errors.Count == 0;

    public Validation At(string path) => new(errors, $"{prefix}{path}.", isPart: true);

    public void Add(string field, string message)
    {
        var key = prefix + field;
        if (!errors.TryGetValue(key, out var messages))
        {
            errors[key] = messages = [];
        }
        if (!messages.Contains(message))
        {
            messages.Add(message);
        }
        ownErrors++;
    }

    public ValidationProblem Problem() =>
        TypedResults.ValidationProblem(errors.ToDictionary(e => e.Key, e => e.Value.ToArray()));

    public string Name(string field, string? value, string requiredMessage)
    {
        var text = Required(field, value, requiredMessage);
        if (text.Length is > 0 and < 2)
        {
            Add(field, "At least 2 characters");
        }
        return text;
    }

    public string Required(string field, string? value, string message, int maxLength = 200)
    {
        var text = value?.Trim() ?? "";
        if (text.Length == 0)
        {
            Add(field, message);
        }
        else if (text.Length > maxLength)
        {
            Add(field, $"{maxLength} characters at most");
        }
        return text;
    }

    public string? Optional(string field, string? value, int maxLength = 200)
    {
        var text = value?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            return null;
        }
        if (text.Length > maxLength)
        {
            Add(field, $"{maxLength} characters at most");
        }
        return text;
    }

    public string Phone(string field, string? value)
    {
        var text = Required(field, value, "Phone is required");
        if (text.Length > 0 && !PhonePattern().IsMatch(text))
        {
            Add(field, "Enter 10 to 15 digits");
        }
        return text;
    }

    public string? OptionalPhone(string field, string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : Phone(field, value);

    // For accounts: needed, and kept in lower case
    public string EmailAddress(string field, string? value)
    {
        var text = (value ?? "").Trim().ToLowerInvariant();
        if (text.Length == 0)
        {
            Add(field, "Email is required");
        }
        else if (text.Length > 254 || !(MailAddress.TryCreate(text, out var parsed) && parsed.Address == text))
        {
            Add(field, "Enter a valid email address");
        }
        return text;
    }

    public string? Email(string field, string? value)
    {
        var text = Optional(field, value, 254);
        if (text is not null && !(MailAddress.TryCreate(text, out var parsed) && parsed.Address == text))
        {
            Add(field, "Enter a valid email");
        }
        return text;
    }

    public string? Gstin(string field, string? value)
    {
        var text = Optional(field, value, 15)?.ToUpperInvariant();
        if (text is not null && !GstinPattern().IsMatch(text))
        {
            Add(field, "Enter a valid 15-character GSTIN");
        }
        return text;
    }

    public string? Hsn(string field, string? value)
    {
        var text = Optional(field, value, 8);
        if (text is not null && !HsnPattern().IsMatch(text))
        {
            Add(field, "HSN is 4 to 8 digits");
        }
        return text;
    }

    public string? UpiId(string field, string? value)
    {
        var text = Optional(field, value, 330);
        if (text is not null && !UpiPattern().IsMatch(text))
        {
            Add(field, "Enter a UPI ID like yourname@bank");
        }
        return text;
    }

    public string? State(string field, string? value)
    {
        var text = Optional(field, value, 60);
        if (text is not null && !IndianStates.IsValid(text))
        {
            Add(field, "Choose a state from the list");
        }
        return text;
    }

    // Rupees and paise, as numeric(12,2) stores them
    public decimal Money(string field, decimal value)
    {
        if (value < 0)
        {
            Add(field, "Cannot be negative");
        }
        else if (decimal.Round(value, 2) != value)
        {
            Add(field, "Use at most 2 decimal places");
        }
        else if (value >= 10_000_000_000m)
        {
            Add(field, "Too large");
        }
        return value;
    }

    public int Count(string field, int value)
    {
        if (value < 0)
        {
            Add(field, "Cannot be negative");
        }
        return value;
    }

    public decimal GstRate(string field, decimal value)
    {
        if (value is < 0 or > 100 || decimal.Round(value, 2) != value)
        {
            Add(field, "Enter a GST rate from 0 to 100");
        }
        return value;
    }

    // The same patterns as the app's forms
    [GeneratedRegex(@"^\+?[0-9 ]{10,15}$")]
    private static partial Regex PhonePattern();

    [GeneratedRegex("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")]
    private static partial Regex GstinPattern();

    [GeneratedRegex("^[0-9]{4,8}$")]
    private static partial Regex HsnPattern();

    [GeneratedRegex(@"^[\w.-]{2,256}@[a-zA-Z]{2,64}$")]
    private static partial Regex UpiPattern();
}
