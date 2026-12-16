using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options, ICurrentBusiness? currentBusiness = null)
    : IdentityUserContext<User, Guid>(options), IDataProtectionKeyContext
{
    // The keys that sign cookies and links, kept here so a restart or a new deploy doesn't end them
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    public DbSet<Business> Businesses => Set<Business>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Supplier> Suppliers => Set<Supplier>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<InvoiceItem> InvoiceItems => Set<InvoiceItem>();
    public DbSet<Payment> Payments => Set<Payment>();

    // Queries only see rows of the signed-in user's business, and none when nobody is signed in
    private Guid? CurrentBusinessId => currentBusiness?.Id;

    public static void Configure(DbContextOptionsBuilder options, string connectionString) =>
        options.UseNpgsql(connectionString).UseSnakeCaseNamingConvention();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // Rupees, exact to the paisa
        configurationBuilder.Properties<decimal>().HavePrecision(12, 2);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>().ToTable("users");
        modelBuilder.Entity<IdentityUserClaim<Guid>>().ToTable("user_claims");
        modelBuilder.Entity<IdentityUserLogin<Guid>>().ToTable("user_logins");
        modelBuilder.Entity<IdentityUserToken<Guid>>().ToTable("user_tokens");

        modelBuilder.Entity<Business>(business =>
        {
            business.HasMany(b => b.Users).WithOne().HasForeignKey(u => u.BusinessId);
            business.HasMany(b => b.Customers).WithOne().HasForeignKey(c => c.BusinessId);
            business.HasMany(b => b.Suppliers).WithOne().HasForeignKey(s => s.BusinessId);
            business.HasMany(b => b.Products).WithOne().HasForeignKey(p => p.BusinessId);
            business.HasMany(b => b.Invoices).WithOne().HasForeignKey(i => i.BusinessId);
            business.HasIndex(b => b.StripeCustomerId).IsUnique();
        });

        modelBuilder.Entity<Customer>().HasQueryFilter(c => c.BusinessId == CurrentBusinessId);
        modelBuilder.Entity<Supplier>().HasQueryFilter(s => s.BusinessId == CurrentBusinessId);

        modelBuilder.Entity<Product>(product =>
        {
            product.HasQueryFilter(p => p.BusinessId == CurrentBusinessId);
            product.Property(p => p.GstRate).HasPrecision(5, 2);
        });

        modelBuilder.Entity<Invoice>(invoice =>
        {
            invoice.HasQueryFilter(i => i.BusinessId == CurrentBusinessId);
            invoice.HasIndex(i => new { i.BusinessId, i.Number }).IsUnique();
            invoice.HasOne(i => i.Customer).WithMany().OnDelete(DeleteBehavior.SetNull);
            invoice.HasMany(i => i.Items).WithOne(item => item.Invoice).HasForeignKey(item => item.InvoiceId);
            invoice.HasMany(i => i.Payments).WithOne(p => p.Invoice).HasForeignKey(p => p.InvoiceId);
        });

        modelBuilder.Entity<InvoiceItem>(item =>
        {
            item.HasQueryFilter(i => i.Invoice.BusinessId == CurrentBusinessId);
            item.Property(i => i.GstRate).HasPrecision(5, 2);
            item.HasOne<Product>()
                .WithMany()
                .HasForeignKey(i => i.ProductId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Payment>().HasQueryFilter(p => p.Invoice.BusinessId == CurrentBusinessId);
    }
}
