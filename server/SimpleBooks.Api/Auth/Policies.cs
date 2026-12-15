namespace SimpleBooks.Api.Auth;

public static class Policies
{
    public const string Admin = "admin";
}

public static class RateLimits
{
    // Signing up and in, invite and reset links, and asking for a reset email, counted per IP address
    public const string Auth = "auth";
}

public static class Passwords
{
    public const int MinLength = 8;

    // How long an account stays locked after five wrong passwords in a row
    public static readonly TimeSpan Lockout = TimeSpan.FromMinutes(5);
}
