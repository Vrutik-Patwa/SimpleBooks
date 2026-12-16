using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Billing;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Customers;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Invoices;
using SimpleBooks.Api.Products;
using SimpleBooks.Api.Suppliers;

namespace SimpleBooks.Api.Businesses;

public record BusinessDto(
    Guid Id,
    string Name,
    string? Address,
    string? Phone,
    string? Email,
    string? Gstin,
    string? State,
    string? UpiId,
    string Plan,
    string? PlanPeriod,
    DateOnly? PlanSince,
    string? PlanVia,
    DateTimeOffset? GuestUntil,
    string Billing);

public record ProfileInput(
    string? Name,
    string? Address,
    string? Phone,
    string? Email,
    string? Gstin,
    string? State,
    string? UpiId);

// Period is "monthly" or "yearly", for a paid plan
public record PlanInput(string? Plan, string? Period);

// Everything a business has. Restoring reads the same shape and ignores the worked-out amounts.
public record BackupDto(
    BusinessDto Business,
    List<CustomerDto> Customers,
    List<SupplierDto> Suppliers,
    List<ProductDto> Products,
    List<InvoiceDto> Invoices);

public static class BusinessEndpoints
{
    public static void MapBusinessEndpoints(this IEndpointRouteBuilder app)
    {
        var business = app.MapGroup("/api/business").RequireAuthorization();
        business.MapGet("/", Get);
        business.MapPut("/", UpdateProfile).RequireAuthorization(Policies.Admin);
        business.MapPut("/plan", ChangePlan).RequireAuthorization(Policies.Admin);

        // As in the app, anyone can download a backup, and only an admin can restore one or reset the data
        var data = app.MapGroup("/api").RequireAuthorization();
        data.MapGet("/backup", Backup);
        data.MapPost("/backup/restore", Restore).RequireAuthorization(Policies.Admin);
        data.MapPost("/demo/reset", ResetDemo).RequireAuthorization(Policies.Admin);
    }

    private static Task<Business> CurrentAsync(AppDbContext db, ICurrentBusiness current, CancellationToken cancellationToken) =>
        db.Businesses.SingleAsync(b => b.Id == current.Id, cancellationToken);

    private static BusinessDto ToDto(Business b, BillingModes billing) =>
        new(b.Id, b.Name, b.Address, b.Phone, b.Email, b.Gstin, b.State, b.UpiId,
            b.Plan, b.PlanPeriod, b.PlanSince, b.PlanVia, b.GuestUntil, billing.For(b));

    private static async Task<Ok<BusinessDto>> Get(
        AppDbContext db, ICurrentBusiness current, BillingModes billing, CancellationToken cancellationToken) =>
        TypedResults.Ok(ToDto(await CurrentAsync(db, current, cancellationToken), billing));

    // The same rules as the app's Profile page
    private static async Task<Results<Ok<BusinessDto>, ValidationProblem>> UpdateProfile(
        ProfileInput input, AppDbContext db, ICurrentBusiness current, BillingModes billing,
        CancellationToken cancellationToken)
    {
        var business = await CurrentAsync(db, current, cancellationToken);
        var check = new Validation();
        business.Name = check.Name("name", input.Name, "Business name is required");
        business.Address = check.Required("address", input.Address, "Address is required", maxLength: 500);
        business.Phone = check.Phone("phone", input.Phone);
        business.Email = check.Email("email", input.Email);
        business.Gstin = check.Gstin("gstin", input.Gstin);
        business.State = check.State("state", input.State);
        if (business.State is null)
        {
            check.Add("state", "Select your state");
        }
        business.UpiId = check.UpiId("upiId", input.UpiId);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(ToDto(business, billing));
    }

    // Switching without a payment, which a guest's business can always do, to try the plans, and
    // development can until Stripe is set up. Otherwise paid plans are bought through Stripe, and
    // one paid through Stripe is changed or cancelled there.
    private static async Task<Results<Ok<BusinessDto>, ValidationProblem, ProblemHttpResult>> ChangePlan(
        PlanInput input, AppDbContext db, ICurrentBusiness current, BillingModes billing, TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var check = new Validation();
        if (input.Plan is null || !Plans.All.Contains(input.Plan))
        {
            check.Add("plan", "Choose free, pro or business");
        }
        else if (input.Plan != Plans.Free && (input.Period is null || !Plans.Periods.Contains(input.Period)))
        {
            check.Add("period", "Choose monthly or yearly");
        }
        if (!check.IsValid)
        {
            return check.Problem();
        }

        var business = await CurrentAsync(db, current, cancellationToken);
        var free = input.Plan == Plans.Free;
        var mode = billing.For(business);
        if (business.PlanVia == BillingEndpoints.ViaStripe)
        {
            return TypedResults.Problem(
                detail: "Your plan is paid through Stripe, so change or cancel it in Stripe billing.",
                statusCode: StatusCodes.Status400BadRequest);
        }
        if (!free && mode == BillingEndpoints.ViaStripe)
        {
            return TypedResults.Problem(
                detail: "Paid plans are bought through Stripe checkout.", statusCode: StatusCodes.Status400BadRequest);
        }
        if (!free && mode != BillingModes.Demo)
        {
            return TypedResults.Problem(
                detail: "Payments aren't set up on this server yet.", statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        business.Plan = input.Plan!;
        business.PlanPeriod = free ? null : input.Period;
        business.PlanSince = free ? null : IndiaTime.Today(clock);
        business.PlanVia = free ? null : BillingModes.Demo;
        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(ToDto(business, billing));
    }

    private static async Task<Ok<BackupDto>> Backup(
        AppDbContext db, ICurrentBusiness current, BillingModes billing, TimeProvider clock,
        CancellationToken cancellationToken) =>
        TypedResults.Ok(new BackupDto(
            ToDto(await CurrentAsync(db, current, cancellationToken), billing),
            await CustomerEndpoints.AllAsync(db, cancellationToken),
            await SupplierEndpoints.AllAsync(db, cancellationToken),
            await ProductEndpoints.AllAsync(db, cancellationToken),
            await InvoiceEndpoints.AllAsync(db, IndiaTime.Today(clock), cancellationToken)));

    // Replaces the records with the backup's, which get new ids so a backup can go into any business.
    // The team and the plan stay as they are: a backup can't add people or a paid plan.
    private static async Task<Results<NoContent, ValidationProblem>> Restore(
        BackupDto backup, AppDbContext db, ICurrentBusiness current, CancellationToken cancellationToken)
    {
        var business = await CurrentAsync(db, current, cancellationToken);
        var check = new Validation();

        if (backup.Business is { } profile)
        {
            var part = check.At("business");
            business.Name = part.Name("name", profile.Name, "Business name is required");
            business.Address = part.Optional("address", profile.Address, maxLength: 500);
            business.Phone = part.OptionalPhone("phone", profile.Phone);
            business.Email = part.Email("email", profile.Email);
            business.Gstin = part.Gstin("gstin", profile.Gstin);
            business.State = part.State("state", profile.State);
            business.UpiId = part.UpiId("upiId", profile.UpiId);
        }

        var customers = new List<Customer>();
        var customerIds = new Dictionary<Guid, Customer>();
        var customerRows = backup.Customers ?? [];
        for (var row = 0; row < customerRows.Count; row++)
        {
            var dto = customerRows[row];
            var customer = CustomerEndpoints.New(business.Id);
            CustomerEndpoints.Apply(
                customer,
                new CustomerInput(dto.Name, dto.Company, dto.Phone, dto.Email, dto.Gstin, dto.State, dto.OpeningBalance),
                check.At($"customers[{row}]"));
            customers.Add(customer);
            customerIds.TryAdd(dto.Id, customer);
        }

        var suppliers = new List<Supplier>();
        var supplierRows = backup.Suppliers ?? [];
        for (var row = 0; row < supplierRows.Count; row++)
        {
            var dto = supplierRows[row];
            var supplier = SupplierEndpoints.New(business.Id);
            SupplierEndpoints.Apply(
                supplier,
                new SupplierInput(dto.Name, dto.Contact, dto.Phone, dto.Email, dto.Payable),
                check.At($"suppliers[{row}]"));
            suppliers.Add(supplier);
        }

        var products = new List<Product>();
        var productIds = new Dictionary<Guid, Product>();
        var productRows = backup.Products ?? [];
        for (var row = 0; row < productRows.Count; row++)
        {
            var dto = productRows[row];
            // The id is set now so invoice items can point at the product before it's saved
            var product = ProductEndpoints.New(business.Id);
            product.Id = Guid.CreateVersion7();
            ProductEndpoints.Apply(
                product,
                new ProductInput(dto.Name, dto.Sku, dto.Hsn, dto.Price, dto.GstRate, dto.Stock, dto.LowStockAlert),
                check.At($"products[{row}]"));
            products.Add(product);
            productIds.TryAdd(dto.Id, product);
        }

        var invoices = new List<Invoice>();
        var numbers = new HashSet<string>();
        var invoiceRows = backup.Invoices ?? [];
        for (var row = 0; row < invoiceRows.Count; row++)
        {
            var dto = invoiceRows[row];
            var part = check.At($"invoices[{row}]");
            var number = part.Required("number", dto.Number, "Invoice number is missing", maxLength: 50);
            if (number.Length > 0 && !numbers.Add(number))
            {
                part.Add("number", "This invoice number appears twice");
            }

            var invoice = new Invoice
            {
                BusinessId = business.Id,
                Number = number,
                Customer = dto.CustomerId is { } customerId ? customerIds.GetValueOrDefault(customerId) : null,
                CustomerName = part.Required("customerName", dto.CustomerName, "Customer name is missing"),
                CustomerGstin = part.Gstin("customerGstin", dto.CustomerGstin),
                CustomerState = part.State("customerState", dto.CustomerState),
                InterState = dto.InterState,
                Date = dto.Date,
                DueDate = dto.DueDate,
            };

            var items = dto.Items ?? [];
            if (items.Count == 0)
            {
                part.Add("items", "An invoice needs at least one item");
            }
            for (var n = 0; n < items.Count; n++)
            {
                var item = items[n];
                var itemPart = part.At($"items[{n}]");
                if (item.Quantity < 1)
                {
                    itemPart.Add("quantity", "At least 1");
                }
                invoice.Items.Add(new InvoiceItem
                {
                    Line = n + 1,
                    ProductId = item.ProductId is { } productId && productIds.TryGetValue(productId, out var product)
                        ? product.Id
                        : null,
                    Name = itemPart.Required("name", item.Name, "Item name is missing"),
                    Hsn = itemPart.Hsn("hsn", item.Hsn),
                    Price = itemPart.Money("price", item.Price),
                    GstRate = itemPart.GstRate("gstRate", item.GstRate),
                    Quantity = item.Quantity,
                });
            }

            var payments = dto.Payments ?? [];
            for (var n = 0; n < payments.Count; n++)
            {
                var payment = payments[n];
                var paymentPart = part.At($"payments[{n}]");
                if (payment.Amount <= 0)
                {
                    paymentPart.Add("amount", "Enter more than ₹0");
                }
                if (payment.Mode is null || !PaymentModes.All.Contains(payment.Mode))
                {
                    paymentPart.Add("mode", "Choose how they paid");
                }
                invoice.Payments.Add(new Payment
                {
                    Date = payment.Date,
                    Amount = paymentPart.Money("amount", payment.Amount),
                    Mode = payment.Mode ?? "",
                    Reference = paymentPart.Optional("reference", payment.Reference, maxLength: 40),
                });
            }

            invoice.UpdateTotals();
            invoices.Add(invoice);
        }

        if (!check.IsValid)
        {
            return check.Problem();
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await DeleteRecordsAsync(db, cancellationToken);
        db.Customers.AddRange(customers);
        db.Suppliers.AddRange(suppliers);
        db.Products.AddRange(products);
        db.Invoices.AddRange(invoices);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return TypedResults.NoContent();
    }

    // Only a guest's copy can go back to the sample shop. A real business would lose its records.
    private static async Task<Results<NoContent, ProblemHttpResult>> ResetDemo(
        AppDbContext db, ICurrentBusiness current, TimeProvider clock, CancellationToken cancellationToken)
    {
        var business = await CurrentAsync(db, current, cancellationToken);
        if (business.GuestUntil is null)
        {
            return TypedResults.Problem(
                detail: "Only a guest's copy of the sample shop can be reset", statusCode: StatusCodes.Status400BadRequest);
        }

        var sample = DemoData.Create(IndiaTime.Today(clock));
        business.Name = sample.Name;
        business.Address = sample.Address;
        business.Phone = sample.Phone;
        business.Email = sample.Email;
        business.Gstin = sample.Gstin;
        business.State = sample.State;
        business.UpiId = sample.UpiId;
        sample.Customers.ForEach(c => c.BusinessId = business.Id);
        sample.Suppliers.ForEach(s => s.BusinessId = business.Id);
        sample.Products.ForEach(p => p.BusinessId = business.Id);
        sample.Invoices.ForEach(i => i.BusinessId = business.Id);

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await DeleteRecordsAsync(db, cancellationToken);
        db.Customers.AddRange(sample.Customers);
        db.Suppliers.AddRange(sample.Suppliers);
        db.Products.AddRange(sample.Products);
        db.Invoices.AddRange(sample.Invoices);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return TypedResults.NoContent();
    }

    // The query filters keep these deletes to the signed-in user's business
    private static async Task DeleteRecordsAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        await db.Invoices.ExecuteDeleteAsync(cancellationToken);
        await db.Customers.ExecuteDeleteAsync(cancellationToken);
        await db.Suppliers.ExecuteDeleteAsync(cancellationToken);
        await db.Products.ExecuteDeleteAsync(cancellationToken);
    }
}
