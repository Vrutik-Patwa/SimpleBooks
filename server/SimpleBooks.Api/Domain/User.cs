using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;

namespace SimpleBooks.Api.Domain;

// Someone who signs in. Each user works for one business, as its admin or as staff.
public class User : IdentityUser<Guid>
{
    [MaxLength(200)]
    public required string Name { get; set; }

    public Guid BusinessId { get; set; }

    // Roles.Admin or Roles.Staff
    [MaxLength(10)]
    public required string Role { get; set; }
}

public static class Roles
{
    // Can do everything
    public const string Admin = "admin";

    // Can view and add records, but not change or delete them
    public const string Staff = "staff";

    public static bool IsValid(string? role) => role is Admin or Staff;
}
