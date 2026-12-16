using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;
using SimpleBooks.Api.Assistant;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Billing;
using SimpleBooks.Api.Businesses;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Customers;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Emails;
using SimpleBooks.Api.Imports;
using SimpleBooks.Api.Invoices;
using SimpleBooks.Api.Products;
using SimpleBooks.Api.Staff;
using SimpleBooks.Api.Suppliers;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentBusiness, CurrentBusiness>();

// Read when the first DbContext is made, so tests can point it at their own database
builder.Services.AddDbContext<AppDbContext>((services, options) =>
    AppDbContext.Configure(
        options,
        ConnectionStrings.ForNpgsql(
            services.GetRequiredService<IConfiguration>().GetConnectionString("SimpleBooks")
                ?? throw new InvalidOperationException(
                    "Set ConnectionStrings__SimpleBooks to a PostgreSQL connection string."))));

// Keys for the sign-in cookie and the invite and reset links, kept in the database, so a restart or
// a new deploy doesn't sign everyone out or break links already sent
builder.Services.AddDataProtection().SetApplicationName("SimpleBooks").PersistKeysToDbContext<AppDbContext>();

builder.Services.AddAppSettings(builder.Configuration);

// Behind a proxy, such as Render's: https comes from X-Forwarded-Proto, and the visitor's address from
// the header named in Proxy:ClientIpHeader. On Render that's Cloudflare's CF-Connecting-IP, which
// visitors can't fake, while they can add their own addresses to X-Forwarded-For.
var clientIpHeader = builder.Configuration["Proxy:ClientIpHeader"];
if (!string.IsNullOrEmpty(clientIpHeader))
{
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardedForHeaderName = clientIpHeader;
        // The proxy's addresses aren't published, and nothing else can reach the app
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
    });
}

builder.Services
    .AddIdentityCore<User>(options =>
    {
        options.User.RequireUniqueEmail = true;
        options.Password.RequiredLength = Passwords.MinLength;
        options.Password.RequireNonAlphanumeric = false;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = Passwords.Lockout;
        options.Tokens.PasswordResetTokenProvider = PasswordResetEndpoints.TokenProvider;
    })
    .AddEntityFrameworkStores<AppDbContext>()
    .AddSignInManager()
    .AddClaimsPrincipalFactory<UserClaimsFactory>()
    .AddTokenProvider<InviteTokenProvider>(Invites.TokenProvider)
    .AddTokenProvider<PasswordResetTokenProvider>(PasswordResetEndpoints.TokenProvider);

builder.Services.AddEmails(builder.Configuration, builder.Environment);
builder.Services.AddScoped<InviteMailer>();
builder.Services.AddAssistant(builder.Configuration);
builder.Services.AddBilling(builder.Configuration);

var authentication = builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme);
authentication.AddIdentityCookies();
authentication.AddExternalProviders(builder.Configuration);
builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.Name = "simplebooks";
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.ExpireTimeSpan = TimeSpan.FromDays(14);
    options.SlidingExpiration = true;
    // An API answers with a status code instead of redirecting to a sign-in page
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };
});

// A changed role reaches the person's signed-in session within a minute
builder.Services.Configure<SecurityStampValidatorOptions>(options =>
    options.ValidationInterval = TimeSpan.FromMinutes(1));

builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Policies.Admin, policy => policy.RequireRole(Roles.Admin));

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy(RateLimits.Auth, context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = context.RequestServices.GetRequiredService<IConfiguration>()
                .GetValue("RateLimits:AuthPerMinute", 10),
            Window = TimeSpan.FromMinutes(1),
        }));
});

builder.Services.AddScoped<GuestAccounts>();
builder.Services.AddSingleton<GuestCleanup>();
builder.Services.AddHostedService(services => services.GetRequiredService<GuestCleanup>());

builder.Services.AddHealthChecks().AddDbContextCheck<AppDbContext>();
builder.Services.AddOpenApi();

var app = builder.Build();

// Brings the database up to date on every start, which also creates it on a new server
if (app.Configuration.GetValue("Database:MigrateOnStart", true))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

if (!string.IsNullOrEmpty(clientIpHeader))
{
    app.UseForwardedHeaders();
}

if (app.Environment.IsDevelopment())
{
    // API docs to try the endpoints in a browser, at /scalar, without Scalar's promotions or telemetry
    app.MapOpenApi();
    app.MapScalarApiReference(options => options
        .WithTitle("SimpleBooks API")
        .HideDeveloperTools()
        .DisableAgent()
        .DisableTelemetry());
}
else
{
    // Browsers remember to use https for the site
    app.UseHsts();
}

app.UseBuiltApp();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapHealthChecks("/api/health");
app.MapAuthEndpoints();
app.MapPasswordResetEndpoints();
app.MapExternalLoginEndpoints();
app.MapStaffEndpoints();
app.MapBusinessEndpoints();
app.MapCustomerEndpoints();
app.MapSupplierEndpoints();
app.MapProductEndpoints();
app.MapInvoiceEndpoints();
app.MapImportEndpoints();
app.MapAssistantEndpoints();
app.MapBillingEndpoints();
app.MapBuiltApp();

app.Run();
