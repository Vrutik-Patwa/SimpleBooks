using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using SimpleBooks.Api.Customers;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Invoices;
using SimpleBooks.Api.Products;

namespace SimpleBooks.Api.Tests;

public class InvoiceTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Staff_CanMakeAnInvoice_WhichGetsTheNextNumberAndGst_AndTakesItsItemsOutOfStock()
    {
        var shop = await ShopAsync(Roles.Staff);

        var response = await shop.Client.PostAsJsonAsync(
            "/api/invoices", NewInvoice(shop.Customer("John Doe"), (shop.Product("A4 Paper Ream"), 2), (shop.Product("Office Chair"), 1)), Token);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var invoice = (await response.Content.ReadFromJsonAsync<InvoiceDto>(Token))!;
        Assert.Equal("INV-1045", invoice.Number);
        Assert.Equal(2640, invoice.Taxable);
        Assert.Equal(237.6m, invoice.Cgst);
        Assert.Equal(237.6m, invoice.Sgst);
        Assert.Equal(0, invoice.Igst);
        Assert.Equal(3115.2m, invoice.Total);
        Assert.Equal("Pending", invoice.Status);
        var stock = await StockAsync(shop.Client);
        Assert.Equal(82, stock["A4 Paper Ream"]);
        Assert.Equal(11, stock["Office Chair"]);
    }

    [Fact]
    public async Task ACustomerInAnotherState_IsChargedIgst()
    {
        var shop = await ShopAsync(Roles.Admin);
        var sharma = shop.Customers.Single(c => c.Name == "Sharma Traders");
        await shop.Client.PutAsJsonAsync(
            $"/api/customers/{sharma.Id}",
            sharma with { Gstin = "24ABCDE1234F1Z5", State = "Gujarat" },
            Token);

        var response = await shop.Client.PostAsJsonAsync("/api/invoices", NewInvoice(sharma.Id, (shop.Product("A4 Paper Ream"), 10)), Token);

        var invoice = (await response.Content.ReadFromJsonAsync<InvoiceDto>(Token))!;
        Assert.True(invoice.InterState);
        Assert.Equal("Gujarat", invoice.CustomerState);
        Assert.Equal("24ABCDE1234F1Z5", invoice.CustomerGstin);
        Assert.Equal(576, invoice.Igst);
        Assert.Equal(0, invoice.Cgst + invoice.Sgst);
    }

    [Fact]
    public async Task AnInvoice_CantSellMoreThanIsInStock()
    {
        var shop = await ShopAsync(Roles.Admin);

        var response = await shop.Client.PostAsJsonAsync(
            "/api/invoices", NewInvoice(shop.Customer("Mehta Stores"), (shop.Product("Printer Ink"), 5)), Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Only 3 of Printer Ink in stock"], errors["items"]);
    }

    [Fact]
    public async Task AnInvoice_NeedsACustomerADueDateAndRealProducts()
    {
        var shop = await ShopAsync(Roles.Admin);

        var empty = await shop.Client.PostAsJsonAsync("/api/invoices", new { customerId = Guid.NewGuid(), items = Array.Empty<object>() }, Token);
        var wrongItem = await shop.Client.PostAsJsonAsync(
            "/api/invoices", NewInvoice(shop.Customer("John Doe"), (Guid.NewGuid(), 0)), Token);

        var errors = (await empty.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Select a customer"], errors["customerId"]);
        Assert.Equal(["Pick a due date"], errors["dueDate"]);
        Assert.Equal(["Add at least one item"], errors["items"]);
        var itemErrors = (await wrongItem.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Select a product"], itemErrors["items[0].productId"]);
        Assert.Equal(["At least 1"], itemErrors["items[0].quantity"]);
    }

    [Fact]
    public async Task EditingAnInvoice_PutsItsItemsBackFirst_AndKeepsThePriceTheyWereSoldAt()
    {
        var shop = await ShopAsync(Roles.Admin);
        var chair = shop.Products.Single(p => p.Name == "Office Chair");
        var invoice = await NumberedAsync(shop.Client, "INV-1044");
        await shop.Client.PutAsJsonAsync($"/api/products/{chair.Id}", chair with { Price = 2500 }, Token);

        var response = await shop.Client.PutAsJsonAsync(
            $"/api/invoices/{invoice.Id}", NewInvoice(invoice.CustomerId!.Value, (chair.Id, 3), (shop.Product("A4 Paper Ream"), 1)), Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var edited = (await response.Content.ReadFromJsonAsync<InvoiceDto>(Token))!;
        Assert.Equal("INV-1044", edited.Number);
        Assert.Equal([2000m, 320m], edited.Items.Select(i => i.Price));
        Assert.Equal(7457.6m, edited.Total);
        var stock = await StockAsync(shop.Client);
        Assert.Equal(10, stock["Office Chair"]);
        Assert.Equal(83, stock["A4 Paper Ream"]);
    }

    [Fact]
    public async Task DeletingAnInvoice_PutsItsItemsBackInStock()
    {
        var shop = await ShopAsync(Roles.Admin);
        var invoice = await NumberedAsync(shop.Client, "INV-1043");

        var response = await shop.Client.DeleteAsync($"/api/invoices/{invoice.Id}", Token);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var stock = await StockAsync(shop.Client);
        Assert.Equal(13, stock["Printer Ink"]);
        Assert.Equal(13, stock["Office Chair"]);
    }

    [Fact]
    public async Task Staff_CantChangeOrDeleteAnInvoice()
    {
        var shop = await ShopAsync(Roles.Staff);
        var invoice = await NumberedAsync(shop.Client, "INV-1044");

        var change = await shop.Client.PutAsJsonAsync(
            $"/api/invoices/{invoice.Id}", NewInvoice(invoice.CustomerId!.Value, (shop.Product("Office Chair"), 2)), Token);
        var delete = await shop.Client.DeleteAsync($"/api/invoices/{invoice.Id}", Token);

        Assert.Equal(HttpStatusCode.Forbidden, change.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
    }

    private async Task<Shop> ShopAsync(string role)
    {
        var client = await app.GuestAsync(role, Token);
        return new Shop(
            client,
            (await client.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!,
            (await client.GetFromJsonAsync<List<ProductDto>>("/api/products", Token))!);
    }

    private static async Task<InvoiceDto> NumberedAsync(HttpClient client, string number) =>
        (await client.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!.Single(i => i.Number == number);

    private static async Task<Dictionary<string, int>> StockAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<List<ProductDto>>("/api/products", Token))!.ToDictionary(p => p.Name, p => p.Stock);

    private static object NewInvoice(Guid customerId, params (Guid ProductId, int Quantity)[] items) =>
        new { customerId, dueDate = "2027-01-15", items = items.Select(i => new { productId = i.ProductId, quantity = i.Quantity }) };

    private sealed record Shop(HttpClient Client, List<CustomerDto> Customers, List<ProductDto> Products)
    {
        public Guid Customer(string name) => Customers.Single(c => c.Name == name).Id;

        public Guid Product(string name) => Products.Single(p => p.Name == name).Id;
    }
}
