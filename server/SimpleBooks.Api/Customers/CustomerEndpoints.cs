using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Customers;

// Id is only read by imports, to update a customer that's already there
public record CustomerInput(
    string? Name,
    string? Company,
    string? Phone,
    string? Email,
    string? Gstin,
    string? State,
    decimal OpeningBalance,
    Guid? Id = null);

// Due is the opening balance plus what is still owed on each invoice
public record CustomerDto(
    Guid Id,
    string Name,
    string? Company,
    string Phone,
    string? Email,
    string? Gstin,
    string? State,
    decimal OpeningBalance,
    decimal Due);

public static class CustomerEndpoints
{
    public static void MapCustomerEndpoints(this IEndpointRouteBuilder app)
    {
        // Anyone in the business can add a customer. Only an admin can change or delete one.
        var customers = app.MapGroup("/api/customers").RequireAuthorization();
        customers.MapGet("/", List);
        customers.MapPost("/", Create);
        customers.MapPut("/{id:guid}", Update).RequireAuthorization(Policies.Admin);
        customers.MapDelete("/{id:guid}", Delete).RequireAuthorization(Policies.Admin);
    }

    public static Customer New(Guid businessId) => new() { BusinessId = businessId, Name = "", Phone = "" };

    public static void Apply(Customer customer, CustomerInput input, Validation check)
    {
        customer.Name = check.Name("name", input.Name, "Customer name is required");
        customer.Company = check.Optional("company", input.Company);
        customer.Phone = check.Phone("phone", input.Phone);
        customer.Email = check.Email("email", input.Email);
        customer.Gstin = check.Gstin("gstin", input.Gstin);
        customer.State = check.State("state", input.State);
        customer.OpeningBalance = check.Money("openingBalance", input.OpeningBalance);
    }

    // What each customer still owes on their invoices. An overpaid invoice counts as nothing owed.
    public static async Task<Dictionary<Guid, decimal>> OwedAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        var invoices = await db.Invoices
            .Where(i => i.CustomerId != null)
            .Select(i => new { CustomerId = i.CustomerId!.Value, Owed = i.Total - i.Payments.Sum(p => p.Amount) })
            .ToListAsync(cancellationToken);
        return invoices
            .Where(i => i.Owed > 0)
            .GroupBy(i => i.CustomerId)
            .ToDictionary(g => g.Key, g => g.Sum(i => i.Owed));
    }

    public static async Task<List<CustomerDto>> AllAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        var owed = await OwedAsync(db, cancellationToken);
        var customers = await db.Customers.OrderBy(c => c.Name).ToListAsync(cancellationToken);
        return customers.Select(c => ToDto(c, owed.GetValueOrDefault(c.Id))).ToList();
    }

    private static CustomerDto ToDto(Customer c, decimal owed) =>
        new(c.Id, c.Name, c.Company, c.Phone, c.Email, c.Gstin, c.State, c.OpeningBalance, c.OpeningBalance + owed);

    private static async Task<Ok<List<CustomerDto>>> List(AppDbContext db, CancellationToken cancellationToken) =>
        TypedResults.Ok(await AllAsync(db, cancellationToken));

    private static async Task<Results<Created<CustomerDto>, ValidationProblem>> Create(
        CustomerInput input, AppDbContext db, ICurrentBusiness business, CancellationToken cancellationToken)
    {
        var customer = New(business.Id!.Value);
        var check = new Validation();
        Apply(customer, input, check);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        db.Customers.Add(customer);
        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Created($"/api/customers/{customer.Id}", ToDto(customer, 0));
    }

    private static async Task<Results<Ok<CustomerDto>, NotFound, ValidationProblem>> Update(
        Guid id, CustomerInput input, AppDbContext db, CancellationToken cancellationToken)
    {
        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        var check = new Validation();
        Apply(customer, input, check);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        await db.SaveChangesAsync(cancellationToken);
        var owed = await OwedAsync(db, cancellationToken);
        return TypedResults.Ok(ToDto(customer, owed.GetValueOrDefault(id)));
    }

    // Their invoices stay, still showing the customer's name
    private static async Task<Results<NoContent, NotFound>> Delete(
        Guid id, AppDbContext db, CancellationToken cancellationToken) =>
        await db.Customers.Where(c => c.Id == id).ExecuteDeleteAsync(cancellationToken) > 0
            ? TypedResults.NoContent()
            : TypedResults.NotFound();
}
