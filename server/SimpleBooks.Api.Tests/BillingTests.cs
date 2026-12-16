using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using SimpleBooks.Api.Billing;
using SimpleBooks.Api.Businesses;
using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Tests;

public class BillingTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task APaidPlan_IsBoughtThroughStripe_AndStartsWhenStripeSaysSo()
    {
        var stripe = new FakeStripe();
        await using var factory = WithStripe(stripe);
        var admin = factory.CreateClient();
        var owner = await admin.SignUpAsync("owner@paying.example", Token);

        var checkout = await admin.PostAsJsonAsync("/api/billing/checkout", new { plan = "pro", period = "monthly" }, Token);
        var beforePaying = (await admin.GetFromJsonAsync<BusinessDto>("/api/business", Token))!;
        stripe.Subscription("sub_1", "active", "price_pro_monthly", owner.Business.Id);
        var webhook = await factory.CreateClient().SendAsync(FakeStripe.CheckoutCompleted("sub_1", owner.Business.Id), Token);
        var afterPaying = (await admin.GetFromJsonAsync<BusinessDto>("/api/business", Token))!;
        var again = await admin.PostAsJsonAsync("/api/billing/checkout", new { plan = "business", period = "yearly" }, Token);

        Assert.Equal("https://checkout.stripe.com/c/pay/cs_test", (await checkout.Content.ReadFromJsonAsync<StripePage>(Token))!.Url);
        var session = stripe.Requests.Single(r => r.Path == "/v1/checkout/sessions").Form;
        Assert.Equal("price_pro_monthly", session["line_items[0][price]"].ToString());
        Assert.Equal(owner.Business.Id.ToString(), session["client_reference_id"].ToString());
        Assert.Equal("http://app.test/pricing?checkout=success", session["success_url"].ToString());
        Assert.Equal(("free", "stripe"), (beforePaying.Plan, beforePaying.Billing));
        Assert.Equal(HttpStatusCode.OK, webhook.StatusCode);
        Assert.Equal(("pro", "monthly", "stripe"), (afterPaying.Plan, afterPaying.PlanPeriod, afterPaying.PlanVia));
        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);
    }

    [Fact]
    public async Task AWebhook_StripeDidntSign_IsRefused()
    {
        var stripe = new FakeStripe();
        await using var factory = WithStripe(stripe);
        var admin = factory.CreateClient();
        var owner = await admin.SignUpAsync("owner@forged.example", Token);
        stripe.Subscription("sub_2", "active", "price_business_yearly", owner.Business.Id);

        var forged = await factory.CreateClient().SendAsync(
            FakeStripe.CheckoutCompleted("sub_2", owner.Business.Id, secret: "whsec_someone_else"), Token);

        Assert.Equal(HttpStatusCode.BadRequest, forged.StatusCode);
        Assert.Equal("free", (await admin.GetFromJsonAsync<BusinessDto>("/api/business", Token))!.Plan);
    }

    [Fact]
    public async Task ACancelledSubscription_GoesBackToFree_ButAnOldOneChangesNothing()
    {
        var stripe = new FakeStripe();
        await using var factory = WithStripe(stripe);
        var admin = factory.CreateClient();
        var owner = await admin.SignUpAsync("owner@leaving.example", Token);
        var stripeCalls = factory.CreateClient();
        stripe.Subscription("sub_3", "active", "price_pro_yearly", owner.Business.Id);
        await stripeCalls.SendAsync(FakeStripe.CheckoutCompleted("sub_3", owner.Business.Id), Token);

        stripe.Subscription("sub_old", "canceled", "price_pro_monthly", owner.Business.Id);
        await stripeCalls.SendAsync(FakeStripe.SubscriptionChanged("customer.subscription.deleted", "sub_old"), Token);
        var stillPaying = (await admin.GetFromJsonAsync<BusinessDto>("/api/business", Token))!;
        stripe.Subscription("sub_3", "canceled", "price_pro_yearly", owner.Business.Id);
        await stripeCalls.SendAsync(FakeStripe.SubscriptionChanged("customer.subscription.deleted", "sub_3"), Token);
        var cancelled = (await admin.GetFromJsonAsync<BusinessDto>("/api/business", Token))!;

        Assert.Equal(("pro", "yearly"), (stillPaying.Plan, stillPaying.PlanPeriod));
        Assert.Equal(("free", null, null), (cancelled.Plan, cancelled.PlanPeriod, cancelled.PlanVia));
    }

    [Fact]
    public async Task StripeBilling_OpensOnceTheBusinessHasACustomerThere()
    {
        var stripe = new FakeStripe();
        await using var factory = WithStripe(stripe);
        var admin = factory.CreateClient();
        var owner = await admin.SignUpAsync("owner@billing.example", Token);

        var tooSoon = await admin.PostAsync("/api/billing/portal", null, Token);
        await admin.PostAsJsonAsync("/api/billing/checkout", new { plan = "business", period = "monthly" }, Token);
        var billing = await admin.PostAsync("/api/billing/portal", null, Token);

        Assert.Equal("This business hasn't paid through Stripe yet.", (await tooSoon.Content.ReadFromJsonAsync<ProblemDetails>(Token))!.Detail);
        Assert.Equal("https://billing.stripe.com/p/session/test", (await billing.Content.ReadFromJsonAsync<StripePage>(Token))!.Url);
        var session = stripe.Requests.Single(r => r.Path == "/v1/billing_portal/sessions").Form;
        Assert.Equal(
            (FakeStripe.CustomerFor(owner.Business.Id), "http://app.test/pricing"),
            (session["customer"].ToString(), session["return_url"].ToString()));
    }

    [Fact]
    public async Task PlansSwitchWithoutAPayment_OnlyForGuestsAndInDevelopment()
    {
        await using var withStripe = WithStripe(new FakeStripe());
        var owner = withStripe.CreateClient();
        await owner.SignUpAsync("owner@rules.example", Token);
        var guest = withStripe.CreateClient();
        await guest.SignInAsGuestAsync(Roles.Admin, Token);
        await using var live = app.Factory.WithWebHostBuilder(builder => builder.UseEnvironment("Production"));
        var liveOwner = live.CreateClient();
        await liveOwner.SignUpAsync("owner@live.example", Token);

        var ownerSwitch = await owner.PutAsJsonAsync("/api/business/plan", new { plan = "pro", period = "monthly" }, Token);
        var guestSwitch = await guest.PutAsJsonAsync("/api/business/plan", new { plan = "pro", period = "monthly" }, Token);
        var guestCheckout = await guest.PostAsJsonAsync("/api/billing/checkout", new { plan = "pro", period = "monthly" }, Token);
        var liveSwitch = await liveOwner.PutAsJsonAsync("/api/business/plan", new { plan = "pro", period = "monthly" }, Token);
        var liveCheckout = await liveOwner.PostAsJsonAsync("/api/billing/checkout", new { plan = "pro", period = "monthly" }, Token);

        Assert.Equal((HttpStatusCode.BadRequest, "Paid plans are bought through Stripe checkout."), await ProblemOf(ownerSwitch));
        Assert.Equal(HttpStatusCode.OK, guestSwitch.StatusCode);
        Assert.Equal("demo", (await guestSwitch.Content.ReadFromJsonAsync<BusinessDto>(Token))!.Billing);
        Assert.Equal((HttpStatusCode.BadRequest, "Guests try plans without paying."), await ProblemOf(guestCheckout));
        Assert.Equal((HttpStatusCode.ServiceUnavailable, "Payments aren't set up on this server yet."), await ProblemOf(liveSwitch));
        Assert.Equal((HttpStatusCode.ServiceUnavailable, "Payments aren't set up on this server yet."), await ProblemOf(liveCheckout));
        Assert.Equal("off", (await liveOwner.GetFromJsonAsync<BusinessDto>("/api/business", Token))!.Billing);
    }

    // With Stripe set up, talking to the stand-in
    private WebApplicationFactory<Program> WithStripe(FakeStripe stripe) =>
        app.Factory.WithWebHostBuilder(builder => builder
            .UseSetting("Stripe:SecretKey", "sk_test_fake")
            .UseSetting("Stripe:WebhookSecret", FakeStripe.WebhookSecret)
            .UseSetting("Stripe:Prices:pro:monthly", "price_pro_monthly")
            .UseSetting("Stripe:Prices:pro:yearly", "price_pro_yearly")
            .UseSetting("Stripe:Prices:business:monthly", "price_business_monthly")
            .UseSetting("Stripe:Prices:business:yearly", "price_business_yearly")
            .ConfigureTestServices(services =>
                services.AddHttpClient(BillingEndpoints.ViaStripe).ConfigurePrimaryHttpMessageHandler(() => stripe)));

    private static async Task<(HttpStatusCode, string?)> ProblemOf(HttpResponseMessage response) =>
        (response.StatusCode, (await response.Content.ReadFromJsonAsync<ProblemDetails>(Token))!.Detail);
}
