using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Tests;

public class GuestTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task GuestAdmin_GetsTheirOwnCopyOfTheSampleShop()
    {
        var first = await app.CreateClient().SignInAsGuestAsync(Roles.Admin, Token);
        var second = await app.CreateClient().SignInAsGuestAsync(Roles.Admin, Token);

        Assert.Equal("Guest Admin", first.Name);
        Assert.Equal(Roles.Admin, first.Role);
        Assert.True(first.Guest);
        Assert.Equal("Shree Office Supplies", first.Business.Name);
        Assert.NotEqual(first.Business.Id, second.Business.Id);
        await using var db = app.Database.CreateContext(first.Business.Id);
        Assert.Equal(22, await db.Invoices.CountAsync(Token));
    }

    [Fact]
    public async Task GuestUser_IsStaff()
    {
        var guest = await app.CreateClient().SignInAsGuestAsync(Roles.Staff, Token);

        Assert.Equal("Guest User", guest.Name);
        Assert.Equal(Roles.Staff, guest.Role);
    }

    [Fact]
    public async Task Guest_RejectsAnUnknownRole()
    {
        var response = await app.CreateClient().PostAsJsonAsync("/api/auth/guest", new { role = "owner" }, Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token);
        Assert.Equal(["Choose admin or staff"], problem!.Errors["role"]);
    }

    [Fact]
    public async Task Cleanup_DeletesExpiredGuestCopiesWithEverythingInThem()
    {
        var expiredClient = app.CreateClient();
        var expired = await expiredClient.SignInAsGuestAsync(Roles.Admin, Token);
        var current = await app.CreateClient().SignInAsGuestAsync(Roles.Admin, Token);
        var account = await app.CreateClient().SignUpAsync("owner@shop.example", Token);
        await using (var db = app.Database.CreateContext())
        {
            await db.Businesses
                .Where(b => b.Id == expired.Business.Id)
                .ExecuteUpdateAsync(set => set.SetProperty(b => b.GuestUntil, DateTimeOffset.UtcNow.AddMinutes(-1)), Token);
        }

        var deleted = await app.Factory.Services.GetRequiredService<GuestCleanup>().DeleteExpiredAsync(Token);

        Assert.Equal(1, deleted);
        await using var check = app.Database.CreateContext();
        Assert.False(await check.Businesses.AnyAsync(b => b.Id == expired.Business.Id, Token));
        Assert.False(await check.Users.AnyAsync(u => u.BusinessId == expired.Business.Id, Token));
        Assert.Equal(0, await check.Invoices.IgnoreQueryFilters().CountAsync(i => i.BusinessId == expired.Business.Id, Token));
        Assert.True(await check.Businesses.AnyAsync(b => b.Id == current.Business.Id, Token));
        Assert.True(await check.Businesses.AnyAsync(b => b.Id == account.Business.Id, Token));
        Assert.Equal(HttpStatusCode.Unauthorized, (await expiredClient.GetAsync("/api/auth/me", Token)).StatusCode);
    }
}
