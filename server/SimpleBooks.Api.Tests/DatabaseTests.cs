using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Tests;

public class DatabaseTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    private static readonly DateOnly Today = new(2026, 12, 15);

    [Fact]
    public void MigrationsMatchTheModel()
    {
        using var db = database.CreateContext();

        Assert.False(
            db.Database.HasPendingModelChanges(),
            "The model changed. Run: dotnet ef migrations add <Name> --project SimpleBooks.Api --output-dir Data/Migrations");
    }

    [Fact]
    public async Task SavesAndLoadsTheSampleShop()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var shop = DemoData.Create(Today);
        await using (var db = database.CreateContext())
        {
            db.Businesses.Add(shop);
            await db.SaveChangesAsync(cancellationToken);
        }

        await using var fresh = database.CreateContext(shop.Id);
        var invoice = await fresh.Invoices
            .Include(i => i.Customer)
            .Include(i => i.Items)
            .Include(i => i.Payments)
            .SingleAsync(i => i.BusinessId == shop.Id && i.Number == "INV-1043", cancellationToken);

        Assert.Equal("Mehta Stores", invoice.Customer?.Name);
        Assert.Equal(Today.AddDays(-4), invoice.Date);
        Assert.Equal(
            new[] { ("Printer Ink", 10), ("Office Chair", 1) },
            invoice.Items.OrderBy(i => i.Line).Select(i => (i.Name, i.Quantity)));
        Assert.Equal(10030, invoice.Total);
        var payment = Assert.Single(invoice.Payments);
        Assert.Equal(5000, payment.Amount);
        Assert.Equal(PaymentModes.Upi, payment.Mode);
        Assert.Equal("434812345678", payment.Reference);
        Assert.Equal(22, await fresh.Invoices.CountAsync(i => i.BusinessId == shop.Id, cancellationToken));
    }

    [Fact]
    public async Task InvoiceNumbersAreUniqueWithinABusiness()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var db = database.CreateContext();
        var first = NewBusiness();
        var second = NewBusiness();
        first.Invoices.Add(NewInvoice("INV-1001"));
        second.Invoices.Add(NewInvoice("INV-1001"));
        db.Businesses.AddRange(first, second);
        await db.SaveChangesAsync(cancellationToken);

        first.Invoices.Add(NewInvoice("INV-1001"));

        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync(cancellationToken));
    }

    [Fact]
    public async Task DeletingACustomerKeepsTheirInvoices()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var shop = DemoData.Create(Today);
        await using (var db = database.CreateContext())
        {
            db.Businesses.Add(shop);
            await db.SaveChangesAsync(cancellationToken);
        }
        var rao = shop.Customers.Single(c => c.Name == "Rao Electricals");

        await using var fresh = database.CreateContext(shop.Id);
        await fresh.Customers.Where(c => c.Id == rao.Id).ExecuteDeleteAsync(cancellationToken);

        var invoices = await fresh.Invoices
            .Where(i => i.BusinessId == shop.Id && i.CustomerName == "Rao Electricals")
            .ToListAsync(cancellationToken);
        Assert.Equal(4, invoices.Count);
        Assert.All(invoices, invoice => Assert.Null(invoice.CustomerId));
    }

    [Fact]
    public async Task TwoStockChanges_CantOverwriteEachOther()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var shop = DemoData.Create(Today);
        await using (var db = database.CreateContext())
        {
            db.Businesses.Add(shop);
            await db.SaveChangesAsync(cancellationToken);
        }
        await using var first = database.CreateContext(shop.Id);
        await using var second = database.CreateContext(shop.Id);
        var paper = await first.Products.SingleAsync(p => p.Sku == "PAP-A4", cancellationToken);
        var samePaper = await second.Products.SingleAsync(p => p.Sku == "PAP-A4", cancellationToken);

        paper.Stock -= 1;
        await first.SaveChangesAsync(cancellationToken);
        samePaper.Stock -= 2;

        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => second.SaveChangesAsync(cancellationToken));
    }

    private static Business NewBusiness() => new() { Name = "Test Traders" };

    private static Invoice NewInvoice(string number) =>
        new() { Number = number, CustomerName = "Walk-in customer", Date = Today, DueDate = Today };
}
