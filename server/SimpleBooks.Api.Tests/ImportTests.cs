using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using SimpleBooks.Api.Customers;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Imports;
using SimpleBooks.Api.Invoices;
using SimpleBooks.Api.Products;

namespace SimpleBooks.Api.Tests;

public class ImportTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ImportingCustomers_UpdatesTheOnesThatMatch_AndAddsTheRest()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var mehta = (await client.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!.Single(c => c.Name == "Mehta Stores");

        var response = await client.PostAsJsonAsync(
            "/api/import/customers",
            new object[]
            {
                new { id = mehta.Id, name = "Mehta Stores", phone = "+91 90000 99999", openingBalance = 0 },
                new { name = "Kumar Agencies", phone = "+91 91111 22222", openingBalance = 250 },
                // An id from somewhere else is added as a new customer
                new { id = Guid.NewGuid(), name = "Patel Brothers", phone = "+91 92222 33333", openingBalance = 0 },
            },
            Token);

        Assert.Equal(new ImportResult(Added: 2, Updated: 1), await response.Content.ReadFromJsonAsync<ImportResult>(Token));
        var customers = (await client.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!;
        Assert.Equal(6, customers.Count);
        Assert.Equal("+91 90000 99999", customers.Single(c => c.Id == mehta.Id).Phone);
    }

    [Fact]
    public async Task AnImportWithABadRow_SavesNothing()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);

        var response = await client.PostAsJsonAsync(
            "/api/import/customers",
            new object[]
            {
                new { name = "Kumar Agencies", phone = "+91 91111 22222", openingBalance = 0 },
                new { name = "Patel Brothers", phone = "12", openingBalance = 0 },
            },
            Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Enter 10 to 15 digits"], errors["[1].phone"]);
        Assert.Equal(4, (await client.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!.Count);
    }

    [Fact]
    public async Task ImportedInvoices_KeepTheirNumber_GetTheirTotalsWorkedOut_AndLeaveStockAlone()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var customers = (await client.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!;
        var products = (await client.GetFromJsonAsync<List<ProductDto>>("/api/products", Token))!;
        var sharma = customers.Single(c => c.Name == "Sharma Traders").Id;
        var paper = products.Single(p => p.Name == "A4 Paper Ream").Id;

        var response = await client.PostAsJsonAsync(
            "/api/import/invoices",
            new[]
            {
                new
                {
                    number = "INV-2000",
                    customerId = sharma,
                    date = "2026-11-02",
                    dueDate = "2026-11-17",
                    items = new[] { new { productId = paper, quantity = 5 } },
                    amountPaid = 1000,
                },
            },
            Token);

        Assert.Equal(new ImportResult(Added: 1, Updated: 0), await response.Content.ReadFromJsonAsync<ImportResult>(Token));
        var invoice = (await client.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!.Single(i => i.Number == "INV-2000");
        Assert.Equal(1888, invoice.Total);
        Assert.Equal("Overdue", invoice.Status);
        var payment = Assert.Single(invoice.Payments);
        Assert.Equal((1000m, PaymentModes.Other, new DateOnly(2026, 11, 2)), (payment.Amount, payment.Mode, payment.Date));
        var stock = (await client.GetFromJsonAsync<List<ProductDto>>("/api/products", Token))!;
        Assert.Equal(84, stock.Single(p => p.Id == paper).Stock);
        var next = await client.PostAsJsonAsync(
            "/api/invoices", new { customerId = sharma, dueDate = "2027-01-31", items = new[] { new { productId = paper, quantity = 1 } } }, Token);
        Assert.Equal("INV-2001", (await next.Content.ReadFromJsonAsync<InvoiceDto>(Token))!.Number);
    }

    [Fact]
    public async Task ImportingAnInvoiceThatsThere_UpdatesIt_AndKeepsItsPayments()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var invoice = (await client.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!.Single(i => i.Number == "INV-1043");
        var paper = (await client.GetFromJsonAsync<List<ProductDto>>("/api/products", Token))!.Single(p => p.Name == "A4 Paper Ream").Id;
        var items = invoice.Items
            .Select(i => new { productId = i.ProductId!.Value, quantity = i.Quantity })
            .Append(new { productId = paper, quantity = 1 });

        var response = await client.PostAsJsonAsync(
            "/api/import/invoices",
            new[] { new { number = "INV-1043", customerId = invoice.CustomerId, date = invoice.Date, items } },
            Token);

        Assert.Equal(new ImportResult(Added: 0, Updated: 1), await response.Content.ReadFromJsonAsync<ImportResult>(Token));
        var updated = (await client.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!.Single(i => i.Number == "INV-1043");
        Assert.Equal(10407.6m, updated.Total);
        Assert.Equal(invoice.DueDate, updated.DueDate);
        Assert.Equal("434812345678", Assert.Single(updated.Payments).Reference);
    }

    [Fact]
    public async Task Staff_CantImport()
    {
        var client = await app.GuestAsync(Roles.Staff, Token);

        var response = await client.PostAsJsonAsync(
            "/api/import/customers", new[] { new { name = "Kumar Agencies", phone = "+91 91111 22222", openingBalance = 0 } }, Token);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}
