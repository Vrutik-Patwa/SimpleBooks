using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Data;

namespace SimpleBooks.Api.Tests;

// Every query is limited to the signed-in user's business, without each query having to say so
public class TenantTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    private static readonly DateOnly Today = new(2026, 12, 15);

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task QueriesOnlySeeTheSignedInUsersBusiness()
    {
        var mine = DemoData.Create(Today);
        var theirs = DemoData.Create(Today);
        await using (var db = database.CreateContext())
        {
            db.Businesses.AddRange(mine, theirs);
            await db.SaveChangesAsync(Token);
        }

        await using var signedIn = database.CreateContext(mine.Id);

        Assert.Equal(4, await signedIn.Customers.CountAsync(Token));
        Assert.Equal(2, await signedIn.Suppliers.CountAsync(Token));
        Assert.Equal(4, await signedIn.Products.CountAsync(Token));
        Assert.Equal(22, await signedIn.Invoices.CountAsync(Token));
        Assert.Equal(40, await signedIn.InvoiceItems.CountAsync(Token));
        Assert.Equal(20, await signedIn.Payments.CountAsync(Token));
        Assert.All(await signedIn.Invoices.ToListAsync(Token), invoice => Assert.Equal(mine.Id, invoice.BusinessId));
    }

    [Fact]
    public async Task QueriesSeeNothing_WhenNobodyIsSignedIn()
    {
        await using (var db = database.CreateContext())
        {
            db.Businesses.Add(DemoData.Create(Today));
            await db.SaveChangesAsync(Token);
        }

        await using var nobody = database.CreateContext();

        Assert.False(await nobody.Customers.AnyAsync(Token));
        Assert.False(await nobody.Invoices.AnyAsync(Token));
        Assert.False(await nobody.Payments.AnyAsync(Token));
    }
}
