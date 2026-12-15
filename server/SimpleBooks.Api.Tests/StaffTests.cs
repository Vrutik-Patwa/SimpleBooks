using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using SimpleBooks.Api.Auth;
using SimpleBooks.Api.Domain;
using SimpleBooks.Api.Emails;
using SimpleBooks.Api.Staff;

namespace SimpleBooks.Api.Tests;

public class StaffTests(TestApp app) : IClassFixture<TestApp>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Admin_SeesTheTeam()
    {
        var client = app.CreateClient();
        await client.SignInAsGuestAsync(Roles.Admin, Token);

        var team = await client.GetFromJsonAsync<StaffMember[]>("/api/staff", Token);

        Assert.Equal(
            new[] { ("Guest Admin", Roles.Admin), ("Priya Nair", Roles.Staff), ("Rahul Shah", Roles.Staff) },
            team!.Select(m => (m.Name, m.Role)));
    }

    [Fact]
    public async Task Admin_CanMakeSomeoneAnAdmin()
    {
        var client = app.CreateClient();
        await client.SignInAsGuestAsync(Roles.Admin, Token);
        var priya = (await client.GetFromJsonAsync<StaffMember[]>("/api/staff", Token))!.Single(m => m.Name == "Priya Nair");

        var response = await client.PutAsJsonAsync($"/api/staff/{priya.Id}/role", new { role = Roles.Admin }, Token);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var team = await client.GetFromJsonAsync<StaffMember[]>("/api/staff", Token);
        Assert.Equal(Roles.Admin, team!.Single(m => m.Id == priya.Id).Role);
    }

    [Fact]
    public async Task TheLastAdmin_CannotStepDown()
    {
        var client = app.CreateClient();
        var admin = await client.SignInAsGuestAsync(Roles.Admin, Token);

        var response = await client.PutAsJsonAsync($"/api/staff/{admin.Id}/role", new { role = Roles.Staff }, Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token);
        Assert.Equal(["There must always be at least one admin"], problem!.Errors["role"]);
    }

    [Fact]
    public async Task Admin_CannotChangeSomeoneInAnotherBusiness()
    {
        var client = app.CreateClient();
        await client.SignInAsGuestAsync(Roles.Admin, Token);
        var stranger = await app.CreateClient().SignInAsGuestAsync(Roles.Admin, Token);

        var response = await client.PutAsJsonAsync($"/api/staff/{stranger.Id}/role", new { role = Roles.Staff }, Token);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Staff_CannotSeeOrChangeTheTeam()
    {
        var client = app.CreateClient();
        var guest = await client.SignInAsGuestAsync(Roles.Staff, Token);

        var list = await client.GetAsync("/api/staff", Token);
        var change = await client.PutAsJsonAsync($"/api/staff/{guest.Id}/role", new { role = Roles.Admin }, Token);
        var add = await client.PostAsJsonAsync(
            "/api/staff", new { name = "New Hire", email = "new.hire@shop.example", role = Roles.Staff }, Token);

        Assert.Equal(HttpStatusCode.Forbidden, list.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, change.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, add.StatusCode);
    }

    [Fact]
    public async Task Admin_AddsSomeoneWithAPassword_WhoCanSignInRightAway()
    {
        var admin = await app.GuestAsync(Roles.Admin, Token);

        var response = await admin.PostAsJsonAsync(
            "/api/staff", new { name = "Anil Kumar", email = "Anil.Kumar@shop.example", role = Roles.Staff, password = "Counter24" }, Token);
        var signIn = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/signin", new { email = "anil.kumar@shop.example", password = "Counter24" }, Token);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var added = (await response.Content.ReadFromJsonAsync<AddedStaffMember>(Token))!;
        Assert.True(added.Member.Joined);
        Assert.Null(added.InviteLink);
        var user = (await signIn.Content.ReadFromJsonAsync<UserResponse>(Token))!;
        Assert.Equal((Roles.Staff, "Shree Office Supplies"), (user.Role, user.Business.Name));
    }

    [Fact]
    public async Task Admin_InvitesSomeone_WhoChoosesTheirOwnPasswordOnce()
    {
        var admin = await app.GuestAsync(Roles.Admin, Token);
        var response = await admin.PostAsJsonAsync(
            "/api/staff", new { name = "Meena Iyer", email = "meena.iyer@shop.example", role = Roles.Staff }, Token);
        var added = (await response.Content.ReadFromJsonAsync<AddedStaffMember>(Token))!;
        var (email, token) = LinkParts(added.InviteLink!);
        var newcomer = app.CreateClient();

        var invitation = await newcomer.GetFromJsonAsync<Invitation>(
            $"/api/auth/join?email={Uri.EscapeDataString(email)}&token={Uri.EscapeDataString(token)}", Token);
        var joined = await newcomer.PostAsJsonAsync("/api/auth/join", new { email, token, password = "Ledger2026" }, Token);
        var again = await app.CreateClient().PostAsJsonAsync("/api/auth/join", new { email, token, password = "Ledger2027" }, Token);

        Assert.False(added.Member.Joined);
        Assert.Equal(("Meena Iyer", "Shree Office Supplies"), (invitation!.Name, invitation.BusinessName));
        Assert.Equal(HttpStatusCode.OK, joined.StatusCode);
        Assert.Equal(Roles.Staff, (await newcomer.GetFromJsonAsync<UserResponse>("/api/auth/me", Token))!.Role);
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);
        var team = (await admin.GetFromJsonAsync<StaffMember[]>("/api/staff", Token))!;
        Assert.True(team.Single(m => m.Name == "Meena Iyer").Joined);
    }

    [Fact]
    public async Task AMadeUpInviteLink_DoesNotWork()
    {
        var admin = await app.GuestAsync(Roles.Admin, Token);
        await admin.PostAsJsonAsync("/api/staff", new { name = "Farah Khan", email = "farah.khan@shop.example", role = Roles.Staff }, Token);

        var response = await app.CreateClient().PostAsJsonAsync(
            "/api/auth/join", new { email = "farah.khan@shop.example", token = "made-up", password = "Ledger2026" }, Token);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(Token);
        Assert.Equal("This invite link has expired or was already used. Ask your admin for a new one.", problem!.Detail);
    }

    [Fact]
    public async Task Admin_GetsANewLink_OnlyForSomeoneWhoHasNotJoined()
    {
        var admin = await app.GuestAsync(Roles.Admin, Token);
        var priya = (await admin.GetFromJsonAsync<StaffMember[]>("/api/staff", Token))!.Single(m => m.Name == "Priya Nair");
        var withPassword = await admin.PostAsJsonAsync(
            "/api/staff", new { name = "Sunil Rao", email = "sunil.rao@shop.example", role = Roles.Staff, password = "Counter24" }, Token);
        var sunil = (await withPassword.Content.ReadFromJsonAsync<AddedStaffMember>(Token))!.Member;

        var priyasLink = await admin.PostAsync($"/api/staff/{priya.Id}/invite", null, Token);
        var sunilsLink = await admin.PostAsync($"/api/staff/{sunil.Id}/invite", null, Token);

        Assert.StartsWith("/join?email=priya-", (await priyasLink.Content.ReadFromJsonAsync<InviteLink>(Token))!.Link);
        var errors = (await sunilsLink.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["Sunil Rao has already joined"], errors["member"]);
    }

    [Fact]
    public async Task ANewStaffMember_NeedsAnEmailNobodyHas()
    {
        var admin = await app.GuestAsync(Roles.Admin, Token);
        await app.CreateClient().SignUpAsync("owner@elsewhere.example", Token);

        var response = await admin.PostAsJsonAsync(
            "/api/staff", new { name = "Owner Elsewhere", email = "owner@elsewhere.example", role = Roles.Staff }, Token);

        var errors = (await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["This email already has a SimpleBooks account"], errors["email"]);
    }

    [Fact]
    public async Task Admin_CanRemoveSomeone_ButNotThemselves()
    {
        var client = app.CreateClient();
        var admin = await client.SignInAsGuestAsync(Roles.Admin, Token);
        var rahul = (await client.GetFromJsonAsync<StaffMember[]>("/api/staff", Token))!.Single(m => m.Name == "Rahul Shah");

        var removed = await client.DeleteAsync($"/api/staff/{rahul.Id}", Token);
        var self = await client.DeleteAsync($"/api/staff/{admin.Id}", Token);

        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        Assert.DoesNotContain("Rahul Shah", (await client.GetFromJsonAsync<StaffMember[]>("/api/staff", Token))!.Select(m => m.Name));
        var errors = (await self.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Token))!.Errors;
        Assert.Equal(["You can't remove yourself"], errors["member"]);
    }

    [Fact]
    public async Task AnInvite_IsEmailedFromTheAdmin_AndItsLinkWorks()
    {
        var admin = app.CreateClient();
        await admin.SignUpAsync("owner@invites.example", Token);

        var response = await admin.PostAsJsonAsync(
            "/api/staff", new { name = "Kavya Menon", email = "kavya.menon@invites.example", role = Roles.Staff }, Token);
        var email = Assert.Single(app.Mailer.To("kavya.menon@invites.example"));
        var (path, address, token) = FakeMailer.LinkIn(email);
        var joined = await app.CreateClient().PostAsJsonAsync("/api/auth/join", new { email = address, token, password = "Ledger2026" }, Token);

        Assert.True((await response.Content.ReadFromJsonAsync<AddedStaffMember>(Token))!.Emailed);
        Assert.Equal("Join Test Traders on SimpleBooks", email.Subject);
        Assert.Equal(new Mailbox("Owner", "owner@invites.example"), email.ReplyTo);
        Assert.Equal("/join", path);
        Assert.Equal(HttpStatusCode.OK, joined.StatusCode);
    }

    [Fact]
    public async Task AnInvite_IsEmailedAgain_OnlyWhenTheAdminAsks()
    {
        var admin = app.CreateClient();
        await admin.SignUpAsync("owner@again.example", Token);
        var added = await admin.PostAsJsonAsync(
            "/api/staff", new { name = "Dev Patel", email = "dev.patel@again.example", role = Roles.Staff }, Token);
        var id = (await added.Content.ReadFromJsonAsync<AddedStaffMember>(Token))!.Member.Id;

        var linkOnly = await admin.PostAsync($"/api/staff/{id}/invite", null, Token);
        var emailed = await admin.PostAsJsonAsync($"/api/staff/{id}/invite", new { send = true }, Token);

        Assert.False((await linkOnly.Content.ReadFromJsonAsync<InviteLink>(Token))!.Emailed);
        Assert.True((await emailed.Content.ReadFromJsonAsync<InviteLink>(Token))!.Emailed);
        Assert.Equal(2, app.Mailer.To("dev.patel@again.example").Length);
    }

    [Fact]
    public async Task AGuestsCompany_EmailsNobody()
    {
        var admin = await app.GuestAsync(Roles.Admin, Token);

        var added = await admin.PostAsJsonAsync(
            "/api/staff", new { name = "A Stranger", email = "stranger@guests.example", role = Roles.Staff }, Token);
        var member = (await added.Content.ReadFromJsonAsync<AddedStaffMember>(Token))!;
        var again = await admin.PostAsJsonAsync($"/api/staff/{member.Member.Id}/invite", new { send = true }, Token);

        Assert.False(member.Emailed);
        Assert.False((await again.Content.ReadFromJsonAsync<InviteLink>(Token))!.Emailed);
        Assert.Empty(app.Mailer.To("stranger@guests.example"));
    }

    [Fact]
    public async Task ACompany_EmailsAFewInvitesAnHour_AtMost()
    {
        await using var factory = app.Factory.WithWebHostBuilder(builder => builder.UseSetting("RateLimits:InviteEmailsPerHour", "2"));
        var admin = factory.CreateClient();
        await admin.SignUpAsync("owner@busy.example", Token);

        var emailed = new List<bool>();
        foreach (var name in new[] { "first", "second", "third" })
        {
            var added = await admin.PostAsJsonAsync(
                "/api/staff", new { name, email = $"{name}@busy.example", role = Roles.Staff }, Token);
            emailed.Add((await added.Content.ReadFromJsonAsync<AddedStaffMember>(Token))!.Emailed);
        }

        Assert.Equal([true, true, false], emailed);
    }

    private static (string Email, string Token) LinkParts(string link)
    {
        var query = QueryHelpers.ParseQuery(new Uri(new Uri("http://localhost"), link).Query);
        return (query["email"].ToString(), query["token"].ToString());
    }

    [Fact]
    public async Task NobodySignedIn_GetsUnauthorized()
    {
        var response = await app.CreateClient().GetAsync("/api/staff", Token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
