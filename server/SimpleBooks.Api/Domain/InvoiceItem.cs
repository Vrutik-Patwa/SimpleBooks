using System.ComponentModel.DataAnnotations;

namespace SimpleBooks.Api.Domain;

// Keeps the product's details as they were on the invoice date
public class InvoiceItem
{
    public Guid Id { get; set; }
    public Guid InvoiceId { get; set; }
    public Invoice Invoice { get; set; } = null!;

    // Order on the invoice, from 1
    public int Line { get; set; }

    // Null once the product is deleted
    public Guid? ProductId { get; set; }

    [MaxLength(200)]
    public required string Name { get; set; }

    [MaxLength(8)]
    public string? Hsn { get; set; }

    // Before tax
    public decimal Price { get; set; }

    public decimal GstRate { get; set; }
    public int Quantity { get; set; }
}
