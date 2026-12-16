using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Common;
using SimpleBooks.Api.Data;
using SimpleBooks.Api.Domain;
using Stripe;

namespace SimpleBooks.Api.Billing;

// Period is "monthly" or "yearly"
public record CheckoutRequest(string? Plan, string? Period);

// A Stripe page to send the admin to
public record StripePage(string Url);

// Paid plans through Stripe: Checkout to start one, the customer portal to change or cancel it, and
// a webhook through which Stripe says what happened. Only the webhook changes a plan, after asking
// Stripe for the subscription itself.
public static class BillingEndpoints
{
    // How a plan was paid for, and the name of the HTTP client that talks to Stripe
    public const string ViaStripe = "stripe";

    public static void AddBilling(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<StripeSettings>(configuration.GetSection("Stripe"));
        services.AddSingleton<BillingModes>();
        services.AddHttpClient(ViaStripe);
        services.AddScoped<IStripeClient>(provider => new StripeClient(
            provider.GetRequiredService<IOptions<StripeSettings>>().Value.SecretKey is { Length: > 0 } key ? key : "sk_not_set",
            httpClient: new SystemNetHttpClient(provider.GetRequiredService<IHttpClientFactory>().CreateClient(ViaStripe))));
    }

    public static void MapBillingEndpoints(this IEndpointRouteBuilder app)
    {
        var billing = app.MapGroup("/api/billing");
        billing.MapPost("/checkout", Checkout).RequireAuthorization(Policies.Admin);
        billing.MapPost("/portal", Portal).RequireAuthorization(Policies.Admin);
        // Stripe signs each call, which is checked instead of a sign-in
        billing.MapPost("/webhook", Webhook).AllowAnonymous();
    }

    private static async Task<Results<Ok<StripePage>, ValidationProblem, ProblemHttpResult>> Checkout(
        CheckoutRequest request, ClaimsPrincipal principal, AppDbContext db, ICurrentBusiness current,
        UserManager<User> users, IStripeClient stripe, IOptions<StripeSettings> stripeSettings,
        IOptions<AppSettings> appSettings, ILoggerFactory loggers, CancellationToken cancellationToken)
    {
        var settings = stripeSettings.Value;
        var business = await db.Businesses.SingleAsync(b => b.Id == current.Id, cancellationToken);
        if (business.GuestUntil is not null)
        {
            return Problem("Guests try plans without paying.", StatusCodes.Status400BadRequest);
        }
        if (!settings.IsSetUp)
        {
            return NotSetUp();
        }

        var check = new Validation();
        if (request.Plan is null || request.Plan == Plans.Free || !Plans.All.Contains(request.Plan))
        {
            check.Add("plan", "Choose pro or business");
        }
        else if (request.Period is null || !Plans.Periods.Contains(request.Period))
        {
            check.Add("period", "Choose monthly or yearly");
        }
        else if (settings.PriceFor(request.Plan, request.Period) is null)
        {
            check.Add("plan", "That plan can't be bought yet");
        }
        if (!check.IsValid)
        {
            return check.Problem();
        }
        if (business.StripeSubscriptionId is not null)
        {
            return Problem(
                "You already pay through Stripe. Change or cancel your plan in Stripe billing.", StatusCodes.Status409Conflict);
        }

        try
        {
            if (business.StripeCustomerId is null)
            {
                var admin = (await users.GetUserAsync(principal))!;
                var customer = await new CustomerService(stripe).CreateAsync(
                    new CustomerCreateOptions
                    {
                        Name = business.Name,
                        Email = admin.Email,
                        Metadata = new() { ["business"] = business.Id.ToString() },
                    },
                    cancellationToken: cancellationToken);
                business.StripeCustomerId = customer.Id;
                await db.SaveChangesAsync(cancellationToken);
            }

            var session = await new Stripe.Checkout.SessionService(stripe).CreateAsync(
                new Stripe.Checkout.SessionCreateOptions
                {
                    Mode = "subscription",
                    Customer = business.StripeCustomerId,
                    ClientReferenceId = business.Id.ToString(),
                    LineItems = [new() { Price = settings.PriceFor(request.Plan!, request.Period!), Quantity = 1 }],
                    SubscriptionData = new() { Metadata = new() { ["business"] = business.Id.ToString() } },
                    SuccessUrl = appSettings.Value.Link("/pricing?checkout=success"),
                    CancelUrl = appSettings.Value.Link("/pricing?checkout=cancelled"),
                },
                cancellationToken: cancellationToken);
            return TypedResults.Ok(new StripePage(session.Url));
        }
        catch (StripeException exception)
        {
            loggers.CreateLogger(typeof(BillingEndpoints)).LogError(exception, "Stripe refused a checkout");
            return NotAnswering();
        }
    }

    private static async Task<Results<Ok<StripePage>, ProblemHttpResult>> Portal(
        AppDbContext db, ICurrentBusiness current, IStripeClient stripe, IOptions<StripeSettings> stripeSettings,
        IOptions<AppSettings> appSettings, ILoggerFactory loggers, CancellationToken cancellationToken)
    {
        if (!stripeSettings.Value.IsSetUp)
        {
            return NotSetUp();
        }
        var business = await db.Businesses.SingleAsync(b => b.Id == current.Id, cancellationToken);
        if (business.StripeCustomerId is null)
        {
            return Problem("This business hasn't paid through Stripe yet.", StatusCodes.Status400BadRequest);
        }

        try
        {
            var session = await new Stripe.BillingPortal.SessionService(stripe).CreateAsync(
                new Stripe.BillingPortal.SessionCreateOptions
                {
                    Customer = business.StripeCustomerId,
                    ReturnUrl = appSettings.Value.Link("/pricing"),
                },
                cancellationToken: cancellationToken);
            return TypedResults.Ok(new StripePage(session.Url));
        }
        catch (StripeException exception)
        {
            loggers.CreateLogger(typeof(BillingEndpoints)).LogError(exception, "Stripe refused a billing portal session");
            return NotAnswering();
        }
    }

    // The event only says which subscription changed. Stripe is then asked for it, so events that
    // arrive late or out of order still leave the plan as the subscription is now, and the API
    // version the event was written in doesn't matter.
    private static async Task<Results<Ok, BadRequest, ProblemHttpResult>> Webhook(
        HttpRequest http, AppDbContext db, IStripeClient stripe, IOptions<StripeSettings> stripeSettings, TimeProvider clock,
        ILoggerFactory loggers, CancellationToken cancellationToken)
    {
        var settings = stripeSettings.Value;
        if (!settings.IsSetUp)
        {
            return NotSetUp();
        }

        Event stripeEvent;
        try
        {
            var json = await new StreamReader(http.Body).ReadToEndAsync(cancellationToken);
            stripeEvent = EventUtility.ConstructEvent(
                json, http.Headers["Stripe-Signature"], settings.WebhookSecret, throwOnApiVersionMismatch: false);
        }
        catch (StripeException)
        {
            return TypedResults.BadRequest();
        }

        var subscriptionId = stripeEvent.Data.Object switch
        {
            Stripe.Checkout.Session { Mode: "subscription" } session => session.SubscriptionId,
            Subscription subscription => subscription.Id,
            _ => null,
        };
        if (subscriptionId is null)
        {
            return TypedResults.Ok();
        }

        try
        {
            var subscription = await new SubscriptionService(stripe).GetAsync(subscriptionId, cancellationToken: cancellationToken);
            await FollowAsync(db, subscription, settings, IndiaTime.Today(clock), cancellationToken);
            return TypedResults.Ok();
        }
        catch (StripeException exception)
        {
            // Stripe tries again later
            loggers.CreateLogger(typeof(BillingEndpoints)).LogError(exception, "Couldn't read subscription {Id}", subscriptionId);
            return NotAnswering();
        }
    }

    // While a subscription is paid for, or Stripe is still retrying a failed payment, the business is
    // on its plan. Once it's cancelled or never paid, the business goes back to Free.
    private static async Task FollowAsync(
        AppDbContext db, Subscription subscription, StripeSettings settings, DateOnly today, CancellationToken cancellationToken)
    {
        var business = await FindAsync(db, subscription, cancellationToken);
        if (business is null)
        {
            return;
        }

        var price = subscription.Items?.Data?.FirstOrDefault()?.Price?.Id;
        var paidFor = price is null ? null : settings.PlanFor(price);
        if ((subscription.Status is "active" or "trialing" or "past_due") && paidFor is { } paid)
        {
            if (business.Plan != paid.Plan || business.PlanPeriod != paid.Period || business.PlanVia != ViaStripe)
            {
                business.PlanSince = today;
            }
            business.Plan = paid.Plan;
            business.PlanPeriod = paid.Period;
            business.PlanVia = ViaStripe;
            business.StripeSubscriptionId = subscription.Id;
            business.StripeCustomerId ??= subscription.CustomerId;
        }
        else if (business.StripeSubscriptionId == subscription.Id)
        {
            business.Plan = Plans.Free;
            business.PlanPeriod = null;
            business.PlanSince = null;
            business.PlanVia = null;
            business.StripeSubscriptionId = null;
        }
        await db.SaveChangesAsync(cancellationToken);
    }

    private static async Task<Business?> FindAsync(AppDbContext db, Subscription subscription, CancellationToken cancellationToken)
    {
        if (subscription.Metadata?.GetValueOrDefault("business") is { } id && Guid.TryParse(id, out var businessId))
        {
            return await db.Businesses.SingleOrDefaultAsync(b => b.Id == businessId, cancellationToken);
        }
        return await db.Businesses.SingleOrDefaultAsync(b => b.StripeCustomerId == subscription.CustomerId, cancellationToken);
    }

    private static ProblemHttpResult NotSetUp() =>
        Problem("Payments aren't set up on this server yet.", StatusCodes.Status503ServiceUnavailable);

    private static ProblemHttpResult NotAnswering() =>
        Problem("Stripe isn't answering right now. Try again in a minute.", StatusCodes.Status502BadGateway);

    private static ProblemHttpResult Problem(string detail, int status) =>
        TypedResults.Problem(detail: detail, statusCode: status);
}

// How a business gets a paid plan: "stripe" through Stripe Checkout, "demo" by switching without a
// payment, as for a guest trying the app or in development, and "off" when it can't
public sealed class BillingModes(IOptions<StripeSettings> stripe, IHostEnvironment environment)
{
    public const string Demo = "demo";

    public string For(Business business) =>
        business.GuestUntil is not null ? Demo
        : stripe.Value.IsSetUp ? BillingEndpoints.ViaStripe
        : environment.IsDevelopment() ? Demo
        : "off";
}
