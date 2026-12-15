using System.Globalization;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Data;

namespace SimpleBooks.Api.Assistant;

// What Gemini is told about a business. The server works out every figure from its records, so
// Gemini only picks the right ones and puts them into words. Amounts on invoices include GST.
public record BusinessFacts(
    string Business,
    DateOnly Today,
    decimal UnpaidOnInvoices,
    decimal OverdueOnInvoices,
    decimal OwedToSuppliers,
    List<CustomerFact> Customers,
    List<UnpaidInvoiceFact> UnpaidInvoices,
    List<MonthFact> LastTwelveMonths,
    List<ProductFact> Products,
    List<SupplierFact> Suppliers,
    List<PaymentFact> RecentPayments)
{
    // Long lists keep their biggest entries, so what's sent to Gemini stays small
    private const int Most = 200;

    public static async Task<BusinessFacts> ForAsync(
        AppDbContext db, Guid businessId, DateOnly today, CancellationToken cancellationToken)
    {
        var business = await db.Businesses.AsNoTracking().SingleAsync(b => b.Id == businessId, cancellationToken);

        var unpaid = await db.Invoices
            .AsNoTracking()
            .Include(i => i.Payments)
            .Where(i => i.Total > i.Payments.Sum(p => p.Amount))
            .ToListAsync(cancellationToken);
        var unpaidInvoices = unpaid
            .Select(i => new UnpaidInvoiceFact(
                i.Number, i.CustomerName, i.Date, i.DueDate, i.Total, i.Paid, i.Balance, i.StatusOn(today),
                i.DueDate < today ? today.DayNumber - i.DueDate.DayNumber : null))
            .OrderByDescending(i => i.DaysOverdue ?? -1)
            .ThenByDescending(i => i.Balance)
            .ToList();

        var lastInvoiced = await db.Invoices
            .Where(i => i.CustomerId != null)
            .GroupBy(i => i.CustomerId!.Value)
            .Select(g => new { CustomerId = g.Key, Last = g.Max(i => i.Date) })
            .ToDictionaryAsync(g => g.CustomerId, g => g.Last, cancellationToken);
        var customers = (await db.Customers.AsNoTracking().ToListAsync(cancellationToken))
            .Select(c =>
            {
                var theirs = unpaid.Where(i => i.CustomerId == c.Id).ToList();
                return new CustomerFact(
                    c.Name, c.Company, c.Phone, c.OpeningBalance,
                    c.OpeningBalance + theirs.Sum(i => i.Balance),
                    theirs.Where(i => i.DueDate < today).Sum(i => i.Balance),
                    lastInvoiced.TryGetValue(c.Id, out var last) ? last : null);
            })
            .OrderByDescending(c => c.Due)
            .ThenBy(c => c.Name)
            .ToList();

        var firstMonth = new DateOnly(today.Year, today.Month, 1).AddMonths(-11);
        var billed = await db.Invoices
            .Where(i => i.Date >= firstMonth)
            .GroupBy(i => new { i.Date.Year, i.Date.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Count = g.Count(), Total = g.Sum(i => i.Total) })
            .ToListAsync(cancellationToken);
        var collected = await db.Payments
            .Where(p => p.Date >= firstMonth)
            .GroupBy(p => new { p.Date.Year, p.Date.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Total = g.Sum(p => p.Amount) })
            .ToListAsync(cancellationToken);
        var months = Enumerable.Range(0, 12)
            .Select(firstMonth.AddMonths)
            .Select(month =>
            {
                var bills = billed.SingleOrDefault(b => b.Year == month.Year && b.Month == month.Month);
                var paid = collected.SingleOrDefault(p => p.Year == month.Year && p.Month == month.Month);
                return new MonthFact(
                    month.ToString("yyyy-MM", CultureInfo.InvariantCulture), bills?.Count ?? 0, bills?.Total ?? 0, paid?.Total ?? 0);
            })
            .ToList();

        var since = today.AddDays(-90);
        var sold = await db.InvoiceItems
            .Where(item => item.Invoice.Date >= since && item.ProductId != null)
            .Select(item => new { ProductId = item.ProductId!.Value, item.Invoice.Date, item.Quantity, Sales = item.Price * item.Quantity })
            .ToListAsync(cancellationToken);
        var products = (await db.Products.AsNoTracking().ToListAsync(cancellationToken))
            .Select(p =>
            {
                var theirs = sold.Where(s => s.ProductId == p.Id).ToList();
                return new ProductFact(
                    p.Name, p.Sku, p.Price, p.GstRate, p.Stock, p.LowStockAlert,
                    theirs.Where(s => s.Date > today.AddDays(-30)).Sum(s => s.Quantity),
                    theirs.Sum(s => s.Quantity),
                    theirs.Sum(s => s.Sales));
            })
            .OrderByDescending(p => p.SalesLast90DaysBeforeTax)
            .ThenBy(p => p.Name)
            .ToList();

        var suppliers = await db.Suppliers
            .OrderByDescending(s => s.Payable)
            .ThenBy(s => s.Name)
            .Select(s => new SupplierFact(s.Name, s.Contact, s.Phone, s.Payable))
            .ToListAsync(cancellationToken);

        var payments = await db.Payments
            .OrderByDescending(p => p.Date)
            .Take(20)
            .Select(p => new PaymentFact(p.Date, p.Invoice.Number, p.Invoice.CustomerName, p.Amount, p.Mode))
            .ToListAsync(cancellationToken);

        return new BusinessFacts(
            business.Name,
            today,
            unpaid.Sum(i => i.Balance),
            unpaid.Where(i => i.DueDate < today).Sum(i => i.Balance),
            suppliers.Sum(s => s.OwedToThem),
            customers.Take(Most).ToList(),
            unpaidInvoices.Take(Most).ToList(),
            months,
            products.Take(Most).ToList(),
            suppliers.Take(Most).ToList(),
            payments);
    }
}

// Due is the opening balance plus what's still owed on their invoices
public record CustomerFact(
    string Name, string? Company, string Phone, decimal OpeningBalance, decimal Due, decimal Overdue, DateOnly? LastInvoiced);

public record UnpaidInvoiceFact(
    string Number, string Customer, DateOnly Date, DateOnly DueDate, decimal Total, decimal Paid, decimal Balance,
    string Status, int? DaysOverdue);

// Billed is what was invoiced that month. Collected is what was paid that month, on any invoice.
public record MonthFact(string Month, int Invoices, decimal Billed, decimal Collected);

public record ProductFact(
    string Name, string Sku, decimal Price, decimal GstRate, int Stock, int LowStockAlert, int SoldLast30Days,
    int SoldLast90Days, decimal SalesLast90DaysBeforeTax);

public record SupplierFact(string Name, string? Contact, string Phone, decimal OwedToThem);

public record PaymentFact(DateOnly Date, string Invoice, string Customer, decimal Amount, string Mode);
