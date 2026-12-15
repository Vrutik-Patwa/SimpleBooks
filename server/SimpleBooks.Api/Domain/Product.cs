using System.ComponentModel.DataAnnotations;

namespace SimpleBooks.Api.Domain;

public class Product
{
    public Guid Id { get; set; }
    public Guid BusinessId { get; set; }

    [MaxLength(200)]
    public required string Name { get; set; }

    [MaxLength(50)]
    public required string Sku { get; set; }

    [MaxLength(8)]
    public string? Hsn { get; set; }

    // Before tax
    public decimal Price { get; set; }

    // A percentage: 0, 5, 18 or 40
    public decimal GstRate { get; set; }

    public int Stock { get; set; }
    public int LowStockAlert { get; set; }

    // PostgreSQL's xmin. Saving fails if someone else changed the product since it was read,
    // so two invoices at the same moment can't both sell the last item.
    [Timestamp]
    public uint Version { get; set; }
}
