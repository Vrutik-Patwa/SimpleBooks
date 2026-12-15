using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using SimpleBooks.Api.Customers;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Invoices;

namespace SimpleBooks.Api.Tests;

public class CustomerTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static object NewCustomer(string name = "Asha Traders") =>
        new { name, company = "Asha Traders Pvt Ltd", phone = "+91 98765 43210", email = "asha@example.com", openingBalance = 1500 };

    [Fact]
    public async Task TheListShowsWhatEachCustomerOwes()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);

        var customers = (await client.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!;

        Assert.Equal(5030, customers.Single(c => c.Name == "Mehta Stores").Due);
        Assert.Equal(3776, customers.Single(c => c.Name == "Rao Electricals").Due);
        Assert.Equal(2360, customers.Single(c => c.Name == "John Doe").Due);
        Assert.Equal(0, customers.Single(c => c.Name == "Sharma Traders").Due);
    }

    [Fact]
    public async Task Staff_CanAddACustomer_ButNotChangeOrDeleteOne()
    {
        var staff = await app.GuestAsync(Roles.Staff, Token);

        var created = await staff.PostAsJsonAsync("/api/customers", NewCustomer(), Token);

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var customer = (await created.Content.ReadFromJsonAsync<CustomerDto>(Token))!;
        Assert.Equal(1500, customer.Due);
        var change = await staff.PutAsJsonAsync($"/api/customers/{customer.Id}", NewCustomer("Renamed"), Token);
        Assert.Equal(HttpStatusCode.Forbidden, change.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.DeleteAsync($"/api/customers/{customer.Id}", Token)).StatusCode);
    }

    [Fact]
    public async Task AddingACustomer_ChecksEveryField()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);

        var response = await client.PostAsJsonAsync(
            "/api/customers",
            new { name = "A", phone = "12345", email = "not-an-email", gstin = "BAD", state = "Atlantis", openingBalance = -5 },
            Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["At least 2 characters"], errors["name"]);
        Assert.Equal(["Enter 10 to 15 digits"], errors["phone"]);
        Assert.Equal(["Enter a valid email"], errors["email"]);
        Assert.Equal(["Enter a valid 15-character GSTIN"], errors["gstin"]);
        Assert.Equal(["Choose a state from the list"], errors["state"]);
        Assert.Equal(["Cannot be negative"], errors["openingBalance"]);
    }

    [Fact]
    public async Task Admin_CanRenameAndDeleteACustomer_WhoseInvoicesStayAsIssued()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var rao = (await client.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!.Single(c => c.Name == "Rao Electricals");

        var renamed = await client.PutAsJsonAsync(
            $"/api/customers/{rao.Id}", new { name = "Rao Electricals & Co", phone = rao.Phone, state = "Gujarat", openingBalance = 0 }, Token);
        var deleted = await client.DeleteAsync($"/api/customers/{rao.Id}", Token);

        Assert.Equal("Rao Electricals & Co", (await renamed.Content.ReadFromJsonAsync<CustomerDto>(Token))!.Name);
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        var invoices = (await client.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!
            .Where(i => i.CustomerName == "Rao Electricals")
            .ToList();
        Assert.Equal(4, invoices.Count);
        Assert.All(invoices, invoice => Assert.Null(invoice.CustomerId));
    }

    [Fact]
    public async Task AnotherBusinessesCustomers_AreOutOfReach()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var stranger = await app.GuestAsync(Roles.Admin, Token);
        var theirs = (await stranger.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))![0];

        var change = await client.PutAsJsonAsync($"/api/customers/{theirs.Id}", NewCustomer(), Token);
        var delete = await client.DeleteAsync($"/api/customers/{theirs.Id}", Token);

        Assert.Equal(HttpStatusCode.NotFound, change.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
    }
}
