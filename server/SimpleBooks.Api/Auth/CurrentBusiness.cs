using System.Security.Claims;
using SimpleBooks.Api.Data;

namespace SimpleBooks.Api.Auth;

public static class ClaimNames
{
    public const string BusinessId = "business";
}

// Read from the sign-in cookie. A user never moves to another business, so it can't go stale.
public sealed class CurrentBusiness(IHttpContextAccessor accessor) : ICurrentBusiness
{
    public Guid? Id =>
        Guid.TryParse(accessor.HttpContext?.User.FindFirstValue(ClaimNames.BusinessId), out var id) ? id : null;
}
