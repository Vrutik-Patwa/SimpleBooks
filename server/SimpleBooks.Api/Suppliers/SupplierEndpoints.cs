using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Suppliers;

// Id is only read by imports, to update a supplier that's already there
public record SupplierInput(
    string? Name,
    string? Contact,
    string? Phone,
    string? Email,
    decimal Payable,
    Guid? Id = null);

public record SupplierDto(Guid Id, string Name, string? Contact, string Phone, string? Email, decimal Payable);

public static class SupplierEndpoints
{
    public static void MapSupplierEndpoints(this IEndpointRouteBuilder app)
    {
        // Anyone in the business can add a supplier. Only an admin can change or delete one.
        var suppliers = app.MapGroup("/api/suppliers").RequireAuthorization();
        suppliers.MapGet("/", List);
        suppliers.MapPost("/", Create);
        suppliers.MapPut("/{id:guid}", Update).RequireAuthorization(Policies.Admin);
        suppliers.MapDelete("/{id:guid}", Delete).RequireAuthorization(Policies.Admin);
    }

    public static Supplier New(Guid businessId) => new() { BusinessId = businessId, Name = "", Phone = "" };

    public static void Apply(Supplier supplier, SupplierInput input, Validation check)
    {
        supplier.Name = check.Name("name", input.Name, "Supplier name is required");
        supplier.Contact = check.Optional("contact", input.Contact);
        supplier.Phone = check.Phone("phone", input.Phone);
        supplier.Email = check.Email("email", input.Email);
        supplier.Payable = check.Money("payable", input.Payable);
    }

    public static async Task<List<SupplierDto>> AllAsync(AppDbContext db, CancellationToken cancellationToken) =>
        (await db.Suppliers.OrderBy(s => s.Name).ToListAsync(cancellationToken)).Select(ToDto).ToList();

    private static SupplierDto ToDto(Supplier s) => new(s.Id, s.Name, s.Contact, s.Phone, s.Email, s.Payable);

    private static async Task<Ok<List<SupplierDto>>> List(AppDbContext db, CancellationToken cancellationToken) =>
        TypedResults.Ok(await AllAsync(db, cancellationToken));

    private static async Task<Results<Created<SupplierDto>, ValidationProblem>> Create(
        SupplierInput input, AppDbContext db, ICurrentBusiness business, CancellationToken cancellationToken)
    {
        var supplier = New(business.Id!.Value);
        var check = new Validation();
        Apply(supplier, input, check);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        db.Suppliers.Add(supplier);
        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Created($"/api/suppliers/{supplier.Id}", ToDto(supplier));
    }

    private static async Task<Results<Ok<SupplierDto>, NotFound, ValidationProblem>> Update(
        Guid id, SupplierInput input, AppDbContext db, CancellationToken cancellationToken)
    {
        var supplier = await db.Suppliers.SingleOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (supplier is null)
        {
            return TypedResults.NotFound();
        }

        var check = new Validation();
        Apply(supplier, input, check);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(ToDto(supplier));
    }

    private static async Task<Results<NoContent, NotFound>> Delete(
        Guid id, AppDbContext db, CancellationToken cancellationToken) =>
        await db.Suppliers.Where(s => s.Id == id).ExecuteDeleteAsync(cancellationToken) > 0
            ? TypedResults.NoContent()
            : TypedResults.NotFound();
}
