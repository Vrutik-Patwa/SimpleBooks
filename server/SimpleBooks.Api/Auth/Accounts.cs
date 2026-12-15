using Microsoft.AspNetCore.Identity;

namespace SimpleBooks.Api.Auth;

public static class Accounts
{
    public const string EmailTaken = "An account with this email already exists. Sign in instead.";

    // "priya.nair@shop.in" becomes "Priya Nair", as in the app
    public static string NameFromEmail(string email)
    {
        var words = email.Split('@')[0].Split(['.', '_', '-'], StringSplitOptions.RemoveEmptyEntries);
        return words.Length == 0
            ? email
            : string.Join(' ', words.Select(word => char.ToUpperInvariant(word[0]) + word[1..]));
    }

    // Identity's error codes, in the app's words
    public static Dictionary<string, string[]> Errors(IdentityResult result, string emailTaken = EmailTaken) =>
        result.Errors
            .Select(error => error.Code switch
            {
                nameof(IdentityErrorDescriber.DuplicateEmail) or nameof(IdentityErrorDescriber.DuplicateUserName) =>
                    (Field: "email", Message: emailTaken),
                nameof(IdentityErrorDescriber.InvalidEmail) or nameof(IdentityErrorDescriber.InvalidUserName) =>
                    (Field: "email", Message: "Enter a valid email address"),
                nameof(IdentityErrorDescriber.PasswordTooShort) =>
                    (Field: "password", Message: $"Use at least {Passwords.MinLength} characters"),
                nameof(IdentityErrorDescriber.PasswordRequiresDigit)
                    or nameof(IdentityErrorDescriber.PasswordRequiresLower)
                    or nameof(IdentityErrorDescriber.PasswordRequiresUpper) =>
                    (Field: "password", Message: "Add a capital letter, a small letter and a number"),
                _ => (Field: "", Message: error.Description),
            })
            .Distinct()
            .GroupBy(error => error.Field, error => error.Message)
            .ToDictionary(group => group.Key, group => group.ToArray());
}
