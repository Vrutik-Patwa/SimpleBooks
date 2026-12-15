using System.ComponentModel.DataAnnotations;

namespace SimpleBooks.Api.Domain;

public class Payment
{
    public Guid Id { get; set; }
    public Guid InvoiceId { get; set; }
    public Invoice Invoice { get; set; } = null!;
    public DateOnly Date { get; set; }
    public decimal Amount { get; set; }

    // One of PaymentModes.All
    [MaxLength(20)]
    public required string Mode { get; set; }

    // A UPI transaction ID, cheque number and so on
    [MaxLength(40)]
    public string? Reference { get; set; }
}

public static class PaymentModes
{
    public const string Upi = "UPI";
    public const string Cash = "Cash";
    public const string BankTransfer = "Bank transfer";
    public const string Cheque = "Cheque";
    public const string Card = "Card";
    public const string Other = "Other";

    public static readonly string[] All = [Upi, Cash, BankTransfer, Cheque, Card, Other];
}
