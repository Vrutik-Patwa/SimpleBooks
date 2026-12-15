using System.ComponentModel.DataAnnotations;

namespace SimpleBooks.Api.Domain;

public class Supplier
{
    public Guid Id { get; set; }
    public Guid BusinessId { get; set; }

    [MaxLength(200)]
    public required string Name { get; set; }

    [MaxLength(200)]
    public string? Contact { get; set; }

    [MaxLength(20)]
    public required string Phone { get; set; }

    [MaxLength(254)]
    public string? Email { get; set; }

    // What the business owes them
    public decimal Payable { get; set; }
}
