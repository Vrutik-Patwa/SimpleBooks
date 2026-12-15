using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using SimpleBooks.Api.Businesses;
using SimpleBooks.Api.Customers;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Invoices;
using SimpleBooks.Api.Staff;

namespace SimpleBooks.Api.Tests;

public class BusinessTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AnyoneCanReadTheProfile_ButOnlyAnAdminCanChangeIt()
    {
        var staff = await app.GuestAsync(Roles.Staff, Token);
        var admin = await app.GuestAsync(Roles.Admin, Token);
        var profile = new
        {
            name = "Shree Office Supplies Pvt Ltd",
            address = "14 FC Road, Pune",
            phone = "+91 98765 43210",
            email = "accounts@example.com",
            gstin = "27abcde1234f1z5",
            state = "Maharashtra",
            upiId = "shree@okhdfc",
        };

        var read = await staff.GetFromJsonAsync<BusinessDto>("/api/business", Token);
        var staffChange = await staff.PutAsJsonAsync("/api/business", profile, Token);
        var adminChange = await admin.PutAsJsonAsync("/api/business", profile, Token);

        Assert.Equal("Shree Office Supplies", read!.Name);
        Assert.Equal(HttpStatusCode.Forbidden, staffChange.StatusCode);
        var changed = (await adminChange.Content.ReadFromJsonAsync<BusinessDto>(Token))!;
        Assert.Equal("Shree Office Supplies Pvt Ltd", changed.Name);
        Assert.Equal("27ABCDE1234F1Z5", changed.Gstin);
    }

    [Fact]
    public async Task TheProfile_HasTheSameRulesAsTheApp()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);

        var response = await client.PutAsJsonAsync("/api/business", new { name = "", address = "", phone = "1", upiId = "nope" }, Token);

        var errors = (await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Business name is required"], errors["name"]);
        Assert.Equal(["Address is required"], errors["address"]);
        Assert.Equal(["Enter 10 to 15 digits"], errors["phone"]);
        Assert.Equal(["Select your state"], errors["state"]);
        Assert.Equal(["Enter a UPI ID like yourname@bank"], errors["upiId"]);
    }

    [Fact]
    public async Task ThePlan_ChangesWithoutAPayment_UntilStripeIsConnected()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);

        var pro = await client.PutAsJsonAsync("/api/business/plan", new { plan = "pro", period = "yearly" }, Token);
        var free = await client.PutAsJsonAsync("/api/business/plan", new { plan = "free" }, Token);
        var gold = await client.PutAsJsonAsync("/api/business/plan", new { plan = "gold" }, Token);

        var upgraded = (await pro.Content.ReadFromJsonAsync<BusinessDto>(Token))!;
        Assert.Equal(("pro", "yearly", "demo"), (upgraded.Plan, upgraded.PlanPeriod, upgraded.PlanVia));
        Assert.NotNull(upgraded.PlanSince);
        var downgraded = (await free.Content.ReadFromJsonAsync<BusinessDto>(Token))!;
        Assert.Equal("free", downgraded.Plan);
        Assert.Null(downgraded.PlanPeriod);
        Assert.Equal(HttpStatusCode.BadRequest, gold.StatusCode);
    }

    [Fact]
    public async Task ABackup_RestoresIntoAnotherBusiness_WithoutItsPlanOrPeople()
    {
        var source = await app.GuestAsync(Roles.Admin, Token);
        await source.PutAsJsonAsync("/api/business/plan", new { plan = "business", period = "monthly" }, Token);
        var backup = (await source.GetFromJsonAsync<BackupDto>("/api/backup", Token))!;
        var target = app.CreateClient();
        var owner = await target.SignUpAsync("restorer@example.com", Token);

        var response = await target.PostAsJsonAsync("/api/backup/restore", backup, Token);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var business = (await target.GetFromJsonAsync<BusinessDto>("/api/business", Token))!;
        Assert.Equal("Shree Office Supplies", business.Name);
        Assert.Equal("free", business.Plan);
        var customers = (await target.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!;
        Assert.Equal(4, customers.Count);
        Assert.Empty(customers.Select(c => c.Id).Intersect(backup.Customers.Select(c => c.Id)));
        var invoices = (await target.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!;
        Assert.Equal(22, invoices.Count);
        var mehta = invoices.Single(i => i.Number == "INV-1043");
        Assert.Equal((10030m, 5000m, "434812345678"), (mehta.Total, mehta.Paid, mehta.Payments[0].Reference));
        Assert.Equal(customers.Single(c => c.Name == "Mehta Stores").Id, mehta.CustomerId);
        var team = (await target.GetFromJsonAsync<List<StaffMember>>("/api/staff", Token))!;
        Assert.Equal([owner.Id], team.Select(m => m.Id));
    }

    [Fact]
    public async Task ABrokenBackup_IsRejected_AndTheDataStays()
    {
        var client = await app.GuestAsync(Roles.Admin, Token);
        var backup = (await client.GetFromJsonAsync<BackupDto>("/api/backup", Token))!;
        var broken = backup with
        {
            Customers = [backup.Customers[0], backup.Customers[1] with { Phone = "1" }, .. backup.Customers.Skip(2)],
            Invoices = [backup.Invoices[0] with { Number = "" }, .. backup.Invoices.Skip(1)],
        };

        var response = await client.PostAsJsonAsync("/api/backup/restore", broken, Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Enter 10 to 15 digits"], errors["customers[1].phone"]);
        Assert.Equal(["Invoice number is missing"], errors["invoices[0].number"]);
        Assert.Equal(22, (await client.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!.Count);
    }

    [Fact]
    public async Task OnlyAGuestsCopy_CanBeResetToTheSampleShop()
    {
        var guest = await app.GuestAsync(Roles.Admin, Token);
        var customer = (await guest.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))![0];
        await guest.DeleteAsync($"/api/customers/{customer.Id}", Token);
        var account = app.CreateClient();
        await account.SignUpAsync("real.shop@example.com", Token);

        var reset = await guest.PostAsync("/api/demo/reset", null, Token);
        var refused = await account.PostAsync("/api/demo/reset", null, Token);

        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);
        Assert.Equal(4, (await guest.GetFromJsonAsync<List<CustomerDto>>("/api/customers", Token))!.Count);
        Assert.Equal(22, (await guest.GetFromJsonAsync<List<InvoiceDto>>("/api/invoices", Token))!.Count);
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        var problem = await refused.Content.ReadFromJsonAsync<ProblemDetails>(Token);
        Assert.Equal("Only a guest's copy of the sample shop can be reset", problem!.Detail);
    }

    [Fact]
    public async Task Staff_CanDownloadABackup_ButNotRestoreOrReset()
    {
        var client = await app.GuestAsync(Roles.Staff, Token);
        var backup = (await client.GetFromJsonAsync<BackupDto>("/api/backup", Token))!;

        var restore = await client.PostAsJsonAsync("/api/backup/restore", backup, Token);
        var reset = await client.PostAsync("/api/demo/reset", null, Token);

        Assert.Equal(22, backup.Invoices.Count);
        Assert.Equal(HttpStatusCode.Forbidden, restore.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, reset.StatusCode);
    }
}
