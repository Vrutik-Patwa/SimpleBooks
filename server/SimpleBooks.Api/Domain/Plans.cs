namespace SimpleBooks.Api.Domain;

// The same plans as client/src/utilities/plans.js
public static class Plans
{
    public const string Free = "free";

    public static readonly string[] All = [Free, "pro", "business"];

    public static readonly string[] Periods = ["monthly", "yearly"];
}
