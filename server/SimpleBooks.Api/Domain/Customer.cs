using System.ComponentModel.DataAnnotations;

namespace SimpleBooks.Api.Domain;

public class Customer
{
    public Guid Id { get; set; }
    public Guid BusinessId { get; set; }

    [MaxLength(200)]
    public required string Name { get; set; }

    [MaxLength(200)]
    public string? Company { get; set; }

    [MaxLength(20)]
    public required string Phone { get; set; }

    [MaxLength(254)]
    public string? Email { get; set; }

    [MaxLength(15)]
    public string? Gstin { get; set; }

    [MaxLength(60)]
    public string? State { get; set; }

    // What they owed before their first invoice in SimpleBooks
    public decimal OpeningBalance { get; set; }
}
