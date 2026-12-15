using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Customers;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Invoices;
using SimpleBooks.Api.Products;
using SimpleBooks.Api.Suppliers;

namespace SimpleBooks.Api.Imports;

public record ImportResult(int Added, int Updated);

// Price and GST rate default to the product's
public record InvoiceImportLine(Guid ProductId, int Quantity, decimal? Price = null, decimal? GstRate = null);

// AmountPaid replaces the payments with one for that amount, unless it matches what's paid already.
// Without it, the payments stay as they are.
public record InvoiceImport(
    string? Number,
    Guid CustomerId,
    DateOnly Date,
    DateOnly? DueDate,
    List<InvoiceImportLine>? Items,
    decimal? AmountPaid = null);

public static class ImportEndpoints
{
    public static void MapImportEndpoints(this IEndpointRouteBuilder app)
    {
        // The app's CSV imports, for admins. Every row is checked, and nothing is saved if one fails.
        var import = app.MapGroup("/api/import").RequireAuthorization(Policies.Admin);
        import.MapPost("/customers", ImportCustomers);
        import.MapPost("/suppliers", ImportSuppliers);
        import.MapPost("/products", ImportProducts);
        import.MapPost("/invoices", ImportInvoices);
    }

    private static Task<Results<Ok<ImportResult>, ValidationProblem>> ImportCustomers(
        List<CustomerInput> rows, AppDbContext db, ICurrentBusiness business, CancellationToken cancellationToken) =>
        ImportAsync(rows, db.Customers, r => r.Id, () => CustomerEndpoints.New(business.Id!.Value),
            CustomerEndpoints.Apply, c => c.Id, db, cancellationToken);

    private static Task<Results<Ok<ImportResult>, ValidationProblem>> ImportSuppliers(
        List<SupplierInput> rows, AppDbContext db, ICurrentBusiness business, CancellationToken cancellationToken) =>
        ImportAsync(rows, db.Suppliers, r => r.Id, () => SupplierEndpoints.New(business.Id!.Value),
            SupplierEndpoints.Apply, s => s.Id, db, cancellationToken);

    private static Task<Results<Ok<ImportResult>, ValidationProblem>> ImportProducts(
        List<ProductInput> rows, AppDbContext db, ICurrentBusiness business, CancellationToken cancellationToken) =>
        ImportAsync(rows, db.Products, r => r.Id, () => ProductEndpoints.New(business.Id!.Value),
            ProductEndpoints.Apply, p => p.Id, db, cancellationToken);

    // A row whose id matches a record updates it. The others are added, with new ids.
    private static async Task<Results<Ok<ImportResult>, ValidationProblem>> ImportAsync<TRecord, TInput>(
        List<TInput> rows, DbSet<TRecord> records, Func<TInput, Guid?> idOf, Func<TRecord> create,
        Action<TRecord, TInput, Validation> apply, Func<TRecord, Guid> keyOf, AppDbContext db,
        CancellationToken cancellationToken)
        where TRecord : class
    {
        var ids = rows.Select(idOf).OfType<Guid>().ToList();
        var existing = (await records.Where(r => ids.Contains(EF.Property<Guid>(r, "Id"))).ToListAsync(cancellationToken))
            .ToDictionary(keyOf);

        var check = new Validation();
        var added = 0;
        for (var row = 0; row < rows.Count; row++)
        {
            if (idOf(rows[row]) is not { } id || !existing.TryGetValue(id, out var record))
            {
                record = create();
                records.Add(record);
                added++;
            }
            apply(record, rows[row], check.At($"[{row}]"));
        }
        if (!check.IsValid)
        {
            return check.Problem();
        }

        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(new ImportResult(added, rows.Count - added));
    }

    // Matched by invoice number, which can follow any numbering. Importing doesn't change stock levels.
    private static async Task<Results<Ok<ImportResult>, ValidationProblem>> ImportInvoices(
        List<InvoiceImport> rows, AppDbContext db, ICurrentBusiness current, CancellationToken cancellationToken)
    {
        var business = await db.Businesses.SingleAsync(b => b.Id == current.Id, cancellationToken);
        var numbers = rows.Select(r => r.Number?.Trim()).OfType<string>().ToList();
        var existing = await db.Invoices
            .WithDetails()
            .Where(i => numbers.Contains(i.Number))
            .ToDictionaryAsync(i => i.Number, cancellationToken);
        var customerIds = rows.Select(r => r.CustomerId).Distinct().ToList();
        var customers = await db.Customers
            .Where(c => customerIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, cancellationToken);
        var productIds = rows.SelectMany(r => r.Items ?? []).Select(l => l.ProductId).Distinct().ToList();
        var products = await db.Products
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, cancellationToken);

        var check = new Validation();
        var seen = new HashSet<string>();
        var added = 0;
        for (var row = 0; row < rows.Count; row++)
        {
            var input = rows[row];
            var part = check.At($"[{row}]");
            var number = part.Required("number", input.Number, "Invoice number is missing", maxLength: 50);
            if (number.Length > 0 && !seen.Add(number))
            {
                part.Add("number", "This invoice number appears twice");
            }
            if (!customers.TryGetValue(input.CustomerId, out var customer))
            {
                part.Add("customerId", "Choose a customer that's on the Customers page");
            }
            var lines = input.Items ?? [];
            if (lines.Count == 0)
            {
                part.Add("items", "An invoice needs at least one item");
            }
            for (var n = 0; n < lines.Count; n++)
            {
                var line = lines[n];
                var linePart = part.At($"items[{n}]");
                if (!products.ContainsKey(line.ProductId))
                {
                    linePart.Add("productId", "Choose a product that's on the Inventory page");
                }
                if (line.Quantity < 1)
                {
                    linePart.Add("quantity", "At least 1");
                }
                if (line.Price is { } price)
                {
                    linePart.Money("price", price);
                }
                if (line.GstRate is { } rate)
                {
                    linePart.GstRate("gstRate", rate);
                }
            }
            if (input.AmountPaid is { } amountPaid)
            {
                part.Money("amountPaid", amountPaid);
            }
            if (!part.IsValid)
            {
                continue;
            }

            var isNew = !existing.TryGetValue(number, out var invoice);
            if (invoice is null)
            {
                invoice = new Invoice { BusinessId = business.Id, Number = number, CustomerName = "" };
                db.Invoices.Add(invoice);
                added++;
            }
            // Without a due date in the file, an invoice keeps its own, and a new one is due on the day
            invoice.DueDate = input.DueDate ?? (isNew ? input.Date : invoice.DueDate);
            invoice.Date = input.Date;
            InvoiceEndpoints.SetCustomer(invoice, customer!, business);
            invoice.Items.Clear();
            invoice.Items.AddRange(lines.Select((line, index) =>
            {
                var product = products[line.ProductId];
                return new InvoiceItem
                {
                    Line = index + 1,
                    ProductId = product.Id,
                    Name = product.Name,
                    Hsn = product.Hsn,
                    Price = line.Price ?? product.Price,
                    GstRate = line.GstRate ?? product.GstRate,
                    Quantity = line.Quantity,
                };
            }));
            invoice.UpdateTotals();

            // Payments recorded in SimpleBooks keep their dates and modes while the file agrees with them
            if (input.AmountPaid is { } paid && Math.Min(paid, invoice.Total) != invoice.Paid)
            {
                invoice.Payments.Clear();
                if (paid > 0)
                {
                    invoice.Payments.Add(new Payment
                    {
                        Date = invoice.Date,
                        Amount = Math.Min(paid, invoice.Total),
                        Mode = PaymentModes.Other,
                    });
                }
            }
        }
        if (!check.IsValid)
        {
            return check.Problem();
        }

        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(new ImportResult(added, rows.Count - added));
    }
}
