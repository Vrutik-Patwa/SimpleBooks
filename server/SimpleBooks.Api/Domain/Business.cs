using System.ComponentModel.DataAnnotations;

namespace SimpleBooks.Api.Domain;

// Everything else belongs to one business
public class Business
{
    public Guid Id { get; set; }

    [MaxLength(200)]
    public required string Name { get; set; }

    // Address, phone and state are filled in on the Profile page after signing up
    [MaxLength(500)]
    public string? Address { get; set; }

    [MaxLength(20)]
    public string? Phone { get; set; }

    [MaxLength(254)]
    public string? Email { get; set; }

    [MaxLength(15)]
    public string? Gstin { get; set; }

    [MaxLength(60)]
    public string? State { get; set; }

    [MaxLength(330)]
    public string? UpiId { get; set; }

    // "free", "pro" or "business"
    [MaxLength(20)]
    public string Plan { get; set; } = "free";

    // For a paid plan: "monthly" or "yearly"
    [MaxLength(10)]
    public string? PlanPeriod { get; set; }

    public DateOnly? PlanSince { get; set; }

    // "stripe" or "demo"
    [MaxLength(10)]
    public string? PlanVia { get; set; }

    // Stripe's ids for the business as a customer, and for the subscription it pays through
    [MaxLength(100)]
    public string? StripeCustomerId { get; set; }

    [MaxLength(100)]
    public string? StripeSubscriptionId { get; set; }

    // Set for a guest's copy of the sample shop, which is deleted after this time
    public DateTimeOffset? GuestUntil { get; set; }

    public List<User> Users { get; } = [];
    public List<Customer> Customers { get; } = [];
    public List<Supplier> Suppliers { get; } = [];
    public List<Product> Products { get; } = [];
    public List<Invoice> Invoices { get; } = [];
}
