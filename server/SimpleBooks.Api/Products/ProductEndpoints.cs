using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Products;

// Id is only read by imports, to update a product that's already there
public record ProductInput(
    string? Name,
    string? Sku,
    string? Hsn,
    decimal Price,
    decimal GstRate,
    int Stock,
    int LowStockAlert,
    Guid? Id = null);

public record ProductDto(
    Guid Id,
    string Name,
    string Sku,
    string? Hsn,
    decimal Price,
    decimal GstRate,
    int Stock,
    int LowStockAlert);

public static class ProductEndpoints
{
    public static void MapProductEndpoints(this IEndpointRouteBuilder app)
    {
        // Anyone in the business can add a product. Only an admin can change or delete one.
        var products = app.MapGroup("/api/products").RequireAuthorization();
        products.MapGet("/", List);
        products.MapPost("/", Create);
        products.MapPut("/{id:guid}", Update).RequireAuthorization(Policies.Admin);
        products.MapDelete("/{id:guid}", Delete).RequireAuthorization(Policies.Admin);
    }

    public static Product New(Guid businessId) => new() { BusinessId = businessId, Name = "", Sku = "" };

    public static void Apply(Product product, ProductInput input, Validation check)
    {
        product.Name = check.Name("name", input.Name, "Product name is required");
        product.Sku = check.Required("sku", input.Sku, "SKU is required", maxLength: 50);
        product.Hsn = check.Hsn("hsn", input.Hsn);
        product.Price = check.Money("price", input.Price);
        product.GstRate = check.GstRate("gstRate", input.GstRate);
        product.Stock = check.Count("stock", input.Stock);
        product.LowStockAlert = check.Count("lowStockAlert", input.LowStockAlert);
    }

    public static async Task<List<ProductDto>> AllAsync(AppDbContext db, CancellationToken cancellationToken) =>
        (await db.Products.OrderBy(p => p.Name).ToListAsync(cancellationToken)).Select(ToDto).ToList();

    private static ProductDto ToDto(Product p) =>
        new(p.Id, p.Name, p.Sku, p.Hsn, p.Price, p.GstRate, p.Stock, p.LowStockAlert);

    private static async Task<Ok<List<ProductDto>>> List(AppDbContext db, CancellationToken cancellationToken) =>
        TypedResults.Ok(await AllAsync(db, cancellationToken));

    private static async Task<Results<Created<ProductDto>, ValidationProblem>> Create(
        ProductInput input, AppDbContext db, ICurrentBusiness business, CancellationToken cancellationToken)
    {
        var product = New(business.Id!.Value);
        var check = new Validation();
        Apply(product, input, check);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        db.Products.Add(product);
        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Created($"/api/products/{product.Id}", ToDto(product));
    }

    private static async Task<Results<Ok<ProductDto>, NotFound, ValidationProblem>> Update(
        Guid id, ProductInput input, AppDbContext db, CancellationToken cancellationToken)
    {
        var product = await db.Products.SingleOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (product is null)
        {
            return TypedResults.NotFound();
        }

        var check = new Validation();
        Apply(product, input, check);
        if (!check.IsValid)
        {
            return check.Problem();
        }

        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(ToDto(product));
    }

    // Invoice items keep what the product was sold as
    private static async Task<Results<NoContent, NotFound>> Delete(
        Guid id, AppDbContext db, CancellationToken cancellationToken) =>
        await db.Products.Where(p => p.Id == id).ExecuteDeleteAsync(cancellationToken) > 0
            ? TypedResults.NoContent()
            : TypedResults.NotFound();
}
