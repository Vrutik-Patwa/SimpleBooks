using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Invoices;

public record InvoiceLineInput(Guid ProductId, int Quantity);

public record InvoiceInput(Guid CustomerId, DateOnly? DueDate, List<InvoiceLineInput>? Items);

public record PaymentInput(DateOnly? Date, decimal Amount, string? Mode, string? Reference);

public record InvoiceItemDto(
    int Line,
    Guid? ProductId,
    string Name,
    string? Hsn,
    decimal Price,
    decimal GstRate,
    int Quantity);

public record PaymentDto(Guid Id, DateOnly Date, decimal Amount, string Mode, string? Reference);

// Status is Paid, Part paid, Pending or Overdue, as of today in India
public record InvoiceDto(
    Guid Id,
    string Number,
    Guid? CustomerId,
    string CustomerName,
    string? CustomerGstin,
    string? CustomerState,
    bool InterState,
    DateOnly Date,
    DateOnly DueDate,
    decimal Taxable,
    decimal Cgst,
    decimal Sgst,
    decimal Igst,
    decimal Total,
    decimal Paid,
    decimal Balance,
    string Status,
    List<InvoiceItemDto> Items,
    List<PaymentDto> Payments);

public static class InvoiceEndpoints
{
    public static void MapInvoiceEndpoints(this IEndpointRouteBuilder app)
    {
        // Anyone in the business can make an invoice. Only an admin can change or delete one,
        // or record and remove payments.
        var invoices = app.MapGroup("/api/invoices").RequireAuthorization();
        invoices.MapGet("/", List);
        invoices.MapGet("/{id:guid}", Get);
        invoices.MapPost("/", Create);
        invoices.MapPut("/{id:guid}", Update).RequireAuthorization(Policies.Admin);
        invoices.MapDelete("/{id:guid}", Delete).RequireAuthorization(Policies.Admin);
        invoices.MapPost("/{id:guid}/payments", AddPayment).RequireAuthorization(Policies.Admin);
        invoices.MapDelete("/{id:guid}/payments/{paymentId:guid}", RemovePayment).RequireAuthorization(Policies.Admin);
    }

    public static IQueryable<Invoice> WithDetails(this IQueryable<Invoice> invoices) =>
        invoices.Include(i => i.Items).Include(i => i.Payments).AsSplitQuery();

    public static async Task<List<InvoiceDto>> AllAsync(AppDbContext db, DateOnly today, CancellationToken cancellationToken) =>
        (await db.Invoices
            .WithDetails()
            .OrderByDescending(i => i.Date)
            .ThenByDescending(i => i.Number)
            .ToListAsync(cancellationToken))
        .Select(i => ToDto(i, today))
        .ToList();

    public static InvoiceDto ToDto(Invoice i, DateOnly today) =>
        new(
            i.Id, i.Number, i.CustomerId, i.CustomerName, i.CustomerGstin, i.CustomerState, i.InterState,
            i.Date, i.DueDate, i.Taxable, i.Cgst, i.Sgst, i.Igst, i.Total, i.Paid, i.Balance, i.StatusOn(today),
            i.Items
                .OrderBy(item => item.Line)
                .Select(item => new InvoiceItemDto(item.Line, item.ProductId, item.Name, item.Hsn, item.Price, item.GstRate, item.Quantity))
                .ToList(),
            i.Payments
                .OrderBy(p => p.Date)
                .Select(p => new PaymentDto(p.Id, p.Date, p.Amount, p.Mode, p.Reference))
                .ToList());

    public static void SetCustomer(Invoice invoice, Customer customer, Business business)
    {
        invoice.CustomerId = customer.Id;
        invoice.CustomerName = customer.Name;
        invoice.CustomerGstin = customer.Gstin;
        invoice.CustomerState = customer.State;
        invoice.InterState = Gst.IsInterState(customer.State, business.State);
    }

    // Saves the changes, giving a new invoice the next INV- number. When another invoice takes that
    // number at the same moment, it tries the one after. Answers 409 if a product's stock changed meanwhile.
    public static async Task<ProblemHttpResult?> SaveAsync(AppDbContext db, Invoice? numbering, CancellationToken cancellationToken)
    {
        for (var attempt = 1; ; attempt++)
        {
            if (numbering is not null)
            {
                numbering.Number = await NextNumberAsync(db, numbering.BusinessId, cancellationToken);
            }
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return null;
            }
            catch (DbUpdateConcurrencyException)
            {
                return TypedResults.Problem(
                    detail: "The stock changed while saving. Try again.", statusCode: StatusCodes.Status409Conflict);
            }
            catch (DbUpdateException exception) when (numbering is not null && attempt < 3 && IsTakenNumber(exception))
            {
            }
        }
    }

    // Like the app: one more than the highest INV-#### number, starting at INV-1001.
    // Imported invoices can use other numbering, which doesn't count.
    private static async Task<string> NextNumberAsync(AppDbContext db, Guid businessId, CancellationToken cancellationToken)
    {
        var highest = await db.Database
            .SqlQuery<long?>(
                $$"""
                SELECT max(substring(number FROM '^INV-([0-9]{1,15})$')::bigint) AS "Value"
                FROM invoices
                WHERE business_id = {{businessId}}
                """)
            .SingleAsync(cancellationToken);
        return $"INV-{Math.Max(1000, highest ?? 0) + 1}";
    }

    private static bool IsTakenNumber(DbUpdateException exception) =>
        exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: "ix_invoices_business_id_number",
        };

    private static Dictionary<Guid, int> Quantities(IEnumerable<InvoiceItem> items) =>
        items
            .Where(i => i.ProductId != null)
            .GroupBy(i => i.ProductId!.Value)
            .ToDictionary(g => g.Key, g => g.Sum(i => i.Quantity));

    // Sets the customer, due date and items, and takes the items out of stock. What's already on the
    // invoice counts as available, and a line for a product it already had keeps that line's price,
    // GST rate and HSN code, as in the app's invoice form.
    private static async Task FillAsync(
        Invoice invoice, InvoiceInput input, Business business, AppDbContext db, Validation check,
        CancellationToken cancellationToken)
    {
        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == input.CustomerId, cancellationToken);
        if (customer is null)
        {
            check.Add("customerId", "Select a customer");
        }
        if (input.DueDate is null)
        {
            check.Add("dueDate", "Pick a due date");
        }

        var lines = input.Items ?? [];
        if (lines.Count == 0)
        {
            check.Add("items", "Add at least one item");
        }
        var had = Quantities(invoice.Items);
        var ids = lines.Select(l => l.ProductId).Concat(had.Keys).Distinct().ToList();
        var products = await db.Products.Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, cancellationToken);
        for (var n = 0; n < lines.Count; n++)
        {
            if (!products.ContainsKey(lines[n].ProductId))
            {
                check.Add($"items[{n}].productId", "Select a product");
            }
            if (lines[n].Quantity < 1)
            {
                check.Add($"items[{n}].quantity", "At least 1");
            }
        }
        if (!check.IsValid)
        {
            return;
        }

        var wanted = lines.GroupBy(l => l.ProductId).ToDictionary(g => g.Key, g => g.Sum(l => l.Quantity));
        foreach (var (productId, quantity) in wanted)
        {
            var product = products[productId];
            var before = had.GetValueOrDefault(productId);
            if (quantity > before && quantity > product.Stock + before)
            {
                check.Add("items", $"Only {product.Stock + before} of {product.Name} in stock");
            }
        }
        if (!check.IsValid)
        {
            return;
        }

        foreach (var (productId, quantity) in had)
        {
            if (products.TryGetValue(productId, out var product))
            {
                product.Stock += quantity;
            }
        }
        foreach (var (productId, quantity) in wanted)
        {
            products[productId].Stock -= quantity;
        }

        var sold = invoice.Items
            .Where(i => i.ProductId != null)
            .GroupBy(i => i.ProductId!.Value)
            .ToDictionary(g => g.Key, g => g.First());
        invoice.Items.Clear();
        invoice.Items.AddRange(lines.Select((line, index) =>
        {
            var product = products[line.ProductId];
            var earlier = sold.GetValueOrDefault(line.ProductId);
            return new InvoiceItem
            {
                Line = index + 1,
                ProductId = product.Id,
                Name = earlier?.Name ?? product.Name,
                Hsn = earlier is null ? product.Hsn : earlier.Hsn,
                Price = earlier?.Price ?? product.Price,
                GstRate = earlier?.GstRate ?? product.GstRate,
                Quantity = line.Quantity,
            };
        }));

        SetCustomer(invoice, customer!, business);
        invoice.DueDate = input.DueDate!.Value;
        invoice.UpdateTotals();
    }

    private static async Task<Ok<List<InvoiceDto>>> List(AppDbContext db, TimeProvider clock, CancellationToken cancellationToken) =>
        TypedResults.Ok(await AllAsync(db, IndiaTime.Today(clock), cancellationToken));

    private static async Task<Results<Ok<InvoiceDto>, NotFound>> Get(
        Guid id, AppDbContext db, TimeProvider clock, CancellationToken cancellationToken)
    {
        var invoice = await db.Invoices.WithDetails().SingleOrDefaultAsync(i => i.Id == id, cancellationToken);
        return invoice is null ? TypedResults.NotFound() : TypedResults.Ok(ToDto(invoice, IndiaTime.Today(clock)));
    }

    private static async Task<Results<Created<InvoiceDto>, ValidationProblem, ProblemHttpResult>> Create(
        InvoiceInput input, AppDbContext db, ICurrentBusiness current, TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var today = IndiaTime.Today(clock);
        var business = await db.Businesses.SingleAsync(b => b.Id == current.Id, cancellationToken);
        var invoice = new Invoice { BusinessId = business.Id, Number = "", CustomerName = "", Date = today };
        var check = new Validation();
        await FillAsync(invoice, input, business, db, check, cancellationToken);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        db.Invoices.Add(invoice);
        if (await SaveAsync(db, invoice, cancellationToken) is { } conflict)
        {
            return conflict;
        }
        return TypedResults.Created($"/api/invoices/{invoice.Id}", ToDto(invoice, today));
    }

    private static async Task<Results<Ok<InvoiceDto>, NotFound, ValidationProblem, ProblemHttpResult>> Update(
        Guid id, InvoiceInput input, AppDbContext db, ICurrentBusiness current, TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var invoice = await db.Invoices.WithDetails().SingleOrDefaultAsync(i => i.Id == id, cancellationToken);
        if (invoice is null)
        {
            return TypedResults.NotFound();
        }

        var business = await db.Businesses.SingleAsync(b => b.Id == current.Id, cancellationToken);
        var check = new Validation();
        await FillAsync(invoice, input, business, db, check, cancellationToken);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        if (await SaveAsync(db, numbering: null, cancellationToken) is { } conflict)
        {
            return conflict;
        }
        return TypedResults.Ok(ToDto(invoice, IndiaTime.Today(clock)));
    }

    // Puts the items back in stock
    private static async Task<Results<NoContent, NotFound, ProblemHttpResult>> Delete(
        Guid id, AppDbContext db, CancellationToken cancellationToken)
    {
        var invoice = await db.Invoices.Include(i => i.Items).SingleOrDefaultAsync(i => i.Id == id, cancellationToken);
        if (invoice is null)
        {
            return TypedResults.NotFound();
        }

        var sold = Quantities(invoice.Items);
        var ids = sold.Keys.ToList();
        foreach (var product in await db.Products.Where(p => ids.Contains(p.Id)).ToListAsync(cancellationToken))
        {
            product.Stock += sold[product.Id];
        }
        db.Invoices.Remove(invoice);

        if (await SaveAsync(db, numbering: null, cancellationToken) is { } conflict)
        {
            return conflict;
        }
        return TypedResults.NoContent();
    }

    // The same rules as the app's payment form
    private static async Task<Results<Ok<InvoiceDto>, NotFound, ValidationProblem>> AddPayment(
        Guid id, PaymentInput input, AppDbContext db, TimeProvider clock, CancellationToken cancellationToken)
    {
        var invoice = await db.Invoices.WithDetails().SingleOrDefaultAsync(i => i.Id == id, cancellationToken);
        if (invoice is null)
        {
            return TypedResults.NotFound();
        }

        var today = IndiaTime.Today(clock);
        var check = new Validation();
        if (input.Amount <= 0)
        {
            check.Add("amount", "Enter more than ₹0");
        }
        else if (input.Amount > invoice.Balance)
        {
            check.Add("amount", "More than what is still due");
        }
        else
        {
            check.Money("amount", input.Amount);
        }
        if (input.Date is null)
        {
            check.Add("date", "Pick a date");
        }
        else if (input.Date > today)
        {
            check.Add("date", "Can't be after today");
        }
        if (input.Mode is null || !PaymentModes.All.Contains(input.Mode))
        {
            check.Add("mode", "Choose how they paid");
        }
        var reference = check.Optional("reference", input.Reference, maxLength: 40);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        invoice.Payments.Add(new Payment
        {
            Date = input.Date!.Value,
            Amount = input.Amount,
            Mode = input.Mode!,
            Reference = reference,
        });
        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(ToDto(invoice, today));
    }

    private static async Task<Results<Ok<InvoiceDto>, NotFound>> RemovePayment(
        Guid id, Guid paymentId, AppDbContext db, TimeProvider clock, CancellationToken cancellationToken)
    {
        var invoice = await db.Invoices.WithDetails().SingleOrDefaultAsync(i => i.Id == id, cancellationToken);
        var payment = invoice?.Payments.SingleOrDefault(p => p.Id == paymentId);
        if (invoice is null || payment is null)
        {
            return TypedResults.NotFound();
        }

        invoice.Payments.Remove(payment);
        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(ToDto(invoice, IndiaTime.Today(clock)));
    }
}
