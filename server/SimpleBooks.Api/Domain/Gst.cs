namespace SimpleBooks.Api.Domain;

public record GstTotals(decimal Taxable, decimal Cgst, decimal Sgst, decimal Igst, decimal Total);

// Must give the same results as client/src/utilities/gst.jsx, to the paisa
public static class Gst
{
    // IGST applies when the customer is in another state
    public static bool IsInterState(string? customerState, string? businessState) =>
        !string.IsNullOrEmpty(customerState)
        && !string.IsNullOrEmpty(businessState)
        && customerState != businessState;

    // Prices are before tax. Same state: CGST + SGST. Different state: IGST.
    public static GstTotals Totals(IReadOnlyCollection<InvoiceItem> items, bool interState)
    {
        var taxable = Round(items.Sum(i => i.Price * i.Quantity));
        var tax = Round(items.Sum(i => i.Price * i.Quantity * i.GstRate / 100));
        var cgst = interState ? 0 : Round(tax / 2);
        return new GstTotals(
            Taxable: taxable,
            Cgst: cgst,
            Sgst: interState ? 0 : tax - cgst,
            Igst: interState ? tax : 0,
            Total: taxable + tax);
    }

    private static decimal Round(decimal amount) =>
        Math.Round(amount, 2, MidpointRounding.AwayFromZero);
}
