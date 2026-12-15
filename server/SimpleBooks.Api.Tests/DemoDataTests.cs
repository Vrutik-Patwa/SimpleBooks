using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Tests;

public class DemoDataTests
{
    private static readonly DateOnly Today = new(2026, 12, 15);

    private readonly Business shop = DemoData.Create(Today);

    [Fact]
    public void HasTheSampleShopsRecords()
    {
        Assert.Equal("Shree Office Supplies", shop.Name);
        Assert.Equal(4, shop.Customers.Count);
        Assert.Equal(2, shop.Suppliers.Count);
        Assert.Equal(4, shop.Products.Count);
        Assert.Equal(22, shop.Invoices.Count);
        Assert.Equal(shop.Invoices.Count, shop.Invoices.DistinctBy(i => i.Number).Count());
    }

    [Fact]
    public void Inv1043IsPartPaid()
    {
        var invoice = Numbered("INV-1043");

        Assert.Equal(8500, invoice.Taxable);
        Assert.Equal(765, invoice.Cgst);
        Assert.Equal(765, invoice.Sgst);
        Assert.Equal(10030, invoice.Total);
        Assert.Equal(5000, invoice.Paid);
        Assert.Equal(5030, invoice.Balance);
        Assert.Equal("Part paid", invoice.StatusOn(Today));
    }

    [Fact]
    public void RecentInvoicesCoverTheOtherStatuses()
    {
        Assert.Equal("Overdue", Numbered("INV-1041").StatusOn(Today));
        Assert.Equal("Paid", Numbered("INV-1042").StatusOn(Today));
        Assert.Equal("Pending", Numbered("INV-1044").StatusOn(Today));
    }

    [Fact]
    public void OlderInvoicesArePaidInFull()
    {
        var older = shop.Invoices.Where(i => i.Date < Today.AddDays(-25)).ToList();

        Assert.Equal(18, older.Count);
        Assert.All(older, invoice => Assert.Equal("Paid", invoice.StatusOn(Today)));
    }

    [Fact]
    public void LeavesTheSameAmountToCollectAsTheAppsDashboard() =>
        // ₹5,030 + ₹2,360 + ₹3,776
        Assert.Equal(11166, shop.Invoices.Sum(i => i.Balance));

    private Invoice Numbered(string number) => shop.Invoices.Single(i => i.Number == number);
}
