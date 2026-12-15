using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Products;
using SimpleBooks.Api.Suppliers;

namespace SimpleBooks.Api.Tests;

// Products and suppliers
public class CatalogTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AddingAProduct_ChecksEveryField()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);

        var response = await client.PostAsJsonAsync(
            "/api/products",
            new { name = "Pen", sku = "", hsn = "12", price = 10.555, gstRate = 120, stock = -1, lowStockAlert = -2 },
            Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["SKU is required"], errors["sku"]);
        Assert.Equal(["HSN is 4 to 8 digits"], errors["hsn"]);
        Assert.Equal(["Use at most 2 decimal places"], errors["price"]);
        Assert.Equal(["Enter a GST rate from 0 to 100"], errors["gstRate"]);
        Assert.Equal(["Cannot be negative"], errors["stock"]);
        Assert.Equal(["Cannot be negative"], errors["lowStockAlert"]);
    }

    [Fact]
    public async Task Staff_CanAddProductsAndSuppliers_ButOnlyAnAdminCanChangeThem()
    {
        var staff = await app.GuestAsync(Roles.Staff, Token);

        var product = await staff.PostAsJsonAsync(
            "/api/products", new { name = "Gel Pen", sku = "PEN-GEL", hsn = "9608", price = 25, gstRate = 18, stock = 200, lowStockAlert = 50 }, Token);
        var supplier = await staff.PostAsJsonAsync(
            "/api/suppliers", new { name = "Pune Stationers", contact = "Anil Joshi", phone = "+91 90000 00021", payable = 4200 }, Token);

        Assert.Equal(HttpStatusCode.Created, product.StatusCode);
        Assert.Equal(HttpStatusCode.Created, supplier.StatusCode);
        var pen = (await product.Content.ReadFromJsonAsync<ProductDto>(Token))!;
        var stationers = (await supplier.Content.ReadFromJsonAsync<SupplierDto>(Token))!;
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PutAsJsonAsync($"/api/products/{pen.Id}", pen, Token)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.DeleteAsync($"/api/suppliers/{stationers.Id}", Token)).StatusCode);
    }

    [Fact]
    public async Task Admin_CanChangeAProduct_AndDeleteASupplier()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var ink = (await client.GetFromJsonAsync<List<ProductDto>>("/api/products", Token))!.Single(p => p.Sku == "INK-BK");
        var apex = (await client.GetFromJsonAsync<List<SupplierDto>>("/api/suppliers", Token))!.Single(s => s.Name == "Apex Paper Co.");

        var restocked = await client.PutAsJsonAsync($"/api/products/{ink.Id}", ink with { Stock = 40 }, Token);
        var deleted = await client.DeleteAsync($"/api/suppliers/{apex.Id}", Token);

        Assert.Equal(40, (await restocked.Content.ReadFromJsonAsync<ProductDto>(Token))!.Stock);
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(["Bright Inks"], (await client.GetFromJsonAsync<List<SupplierDto>>("/api/suppliers", Token))!.Select(s => s.Name));
    }
}
