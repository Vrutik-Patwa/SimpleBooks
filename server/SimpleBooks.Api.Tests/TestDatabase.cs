using Microsoft.EntityFrameworkCore;
using Npgsql;
using SimpleBooks.Api.Data;

namespace SimpleBooks.Api.Tests;

// A new, migrated database for one test class, dropped when the class finishes. It's made on
// the PostgreSQL server in the ConnectionStrings__SimpleBooks variable, or the local one.
public sealed class TestDatabase : IAsyncLifetime
{
    public string ConnectionString { get; } = new NpgsqlConnectionStringBuilder(
        Environment.GetEnvironmentVariable("ConnectionStrings__SimpleBooks")
            ?? "Host=localhost;Port=5432;Username=postgres;Password=postgres")
    {
        Database = $"simplebooks_test_{Guid.NewGuid():N}",
    }.ConnectionString;

    // Queries see the rows of businessId, as if one of its users were signed in
    public AppDbContext CreateContext(Guid? businessId = null)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>();
        AppDbContext.Configure(options, ConnectionString);
        return new AppDbContext(options.Options, new FixedBusiness(businessId));
    }

    public async ValueTask InitializeAsync()
    {
        await using var db = CreateContext();
        await db.Database.MigrateAsync();
    }

    public async ValueTask DisposeAsync()
    {
        await using var db = CreateContext();
        await db.Database.EnsureDeletedAsync();
    }

    private sealed record FixedBusiness(Guid? Id) : ICurrentBusiness;
}
