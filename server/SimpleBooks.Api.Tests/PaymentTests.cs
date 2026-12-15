using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Invoices;

namespace SimpleBooks.Api.Tests;

public class PaymentTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    // Dates with a day to spare either side of today in India
    private static readonly string Yesterday = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1)).ToString("yyyy-MM-dd");
    private static readonly string DayAfterTomorrow = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)).ToString("yyyy-MM-dd");

    [Fact]
    public async Task PayingWhatIsLeft_MakesAPartPaidInvoicePaid()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var invoice = await NumberedAsync(client, "INV-1043");

        var response = await client.PostAsJsonAsync(
            $"/api/invoices/{invoice.Id}/payments", new { date = Yesterday, amount = 5030, mode = "Cash", reference = "Counter receipt 18" }, Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var paid = (await response.Content.ReadFromJsonAsync<InvoiceDto>(Token))!;
        Assert.Equal("Paid", paid.Status);
        Assert.Equal(0, paid.Balance);
        Assert.Equal([5000m, 5030m], paid.Payments.Select(p => p.Amount).Order());
    }

    [Fact]
    public async Task APayment_CantBeMoreThanWhatIsDue_DatedInTheFuture_OrMadeWithoutAMode()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var invoice = await NumberedAsync(client, "INV-1043");

        var tooMuch = await client.PostAsJsonAsync(
            $"/api/invoices/{invoice.Id}/payments", new { date = DayAfterTomorrow, amount = 6000, mode = "Bitcoin" }, Token);
        var nothing = await client.PostAsJsonAsync(
            $"/api/invoices/{invoice.Id}/payments", new { date = Yesterday, amount = 0, mode = "UPI" }, Token);

        var errors = (await tooMuch.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["More than what is still due"], errors["amount"]);
        Assert.Equal(["Can't be after today"], errors["date"]);
        Assert.Equal(["Choose how they paid"], errors["mode"]);
        var zero = (await nothing.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Enter more than ₹0"], zero["amount"]);
    }

    [Fact]
    public async Task RemovingAPayment_BringsTheBalanceBack()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var invoice = await NumberedAsync(client, "INV-1042");

        var response = await client.DeleteAsync($"/api/invoices/{invoice.Id}/payments/{invoice.Payments[0].Id}", Token);

        var unpaid = (await response.Content.ReadFromJsonAsync<InvoiceDto>(Token))!;
        Assert.Equal(14160, unpaid.Balance);
        Assert.Equal("Pending", unpaid.Status);
    }

    [Fact]
    public async Task Staff_CantRecordOrRemovePayments()
    {
        var client = await app.GuestAsync(Roles.Staff, Token);
        var invoice = await NumberedAsync(client, "INV-1043");

        var record = await client.PostAsJsonAsync(
            $"/api/invoices/{invoice.Id}/payments", new { date = Yesterday, amount = 100, mode = "UPI" }, Token);
        var remove = await client.DeleteAsync($"/api/invoices/{invoice.Id}/payments/{invoice.Payments[0].Id}", Token);

        Assert.Equal(HttpStatusCode.Forbidden, record.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, remove.StatusCode);
    }

    private static async Task<InvoiceDto> NumberedAsync(HttpClient client, string number) =>
        (await client.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!.Single(i => i.Number == number);
}
