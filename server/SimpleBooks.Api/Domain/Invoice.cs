using System.ComponentModel.DataAnnotations;

namespace SimpleBooks.Api.Domain;

public class Invoice
{
    public Guid Id { get; set; }
    public Guid BusinessId { get; set; }

    // Unique within a business, such as INV-1043
    [MaxLength(50)]
    public required string Number { get; set; }

    // Null once the customer is deleted. The invoice keeps their name, GSTIN and state.
    public Guid? CustomerId { get; set; }
    public Customer? Customer { get; set; }

    [MaxLength(200)]
    public required string CustomerName { get; set; }

    [MaxLength(15)]
    public string? CustomerGstin { get; set; }

    // The place of supply
    [MaxLength(60)]
    public string? CustomerState { get; set; }

    // Charges IGST instead of CGST and SGST
    public bool InterState { get; set; }

    public DateOnly Date { get; set; }
    public DateOnly DueDate { get; set; }

    // Set by UpdateTotals and kept as issued
    public decimal Taxable { get; set; }
    public decimal Cgst { get; set; }
    public decimal Sgst { get; set; }
    public decimal Igst { get; set; }
    public decimal Total { get; set; }

    public List<InvoiceItem> Items { get; } = [];
    public List<Payment> Payments { get; } = [];

    public decimal Paid => Payments.Sum(p => p.Amount);

    // Never below zero, even when an edit makes the invoice smaller than what was paid
    public decimal Balance => Math.Max(0, Total - Paid);

    public string StatusOn(DateOnly today) =>
        Balance == 0 ? "Paid"
        : DueDate < today ? "Overdue"
        : Paid > 0 ? "Part paid"
        : "Pending";

    public void UpdateTotals()
    {
        var totals = Gst.Totals(Items, InterState);
        Taxable = totals.Taxable;
        Cgst = totals.Cgst;
        Sgst = totals.Sgst;
        Igst = totals.Igst;
        Total = totals.Total;
    }
}
