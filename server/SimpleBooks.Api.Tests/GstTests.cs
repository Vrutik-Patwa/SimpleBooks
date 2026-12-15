using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Tests;

// Mirrors client/src/utilities/gst.test.js, so the server and the app agree
public class GstTests
{
    private static readonly InvoiceItem[] Items = [Item(100, 2, 18), Item(50, 1, 5)];

    [Fact]
    public void SplitsTheTaxIntoCgstAndSgst_ForACustomerInTheSameState() =>
        Assert.Equal(new GstTotals(250, 19.25m, 19.25m, 0, 288.5m), Gst.Totals(Items, interState: false));

    [Fact]
    public void ChargesIgstInstead_ForACustomerInAnotherState() =>
        Assert.Equal(new GstTotals(250, 0, 0, 38.5m, 288.5m), Gst.Totals(Items, interState: true));

    [Fact]
    public void PutsTheOddPaisaInCgst_WhenTheTaxDoesNotSplitEvenly()
    {
        // 5% of ₹1 is 5 paise
        var totals = Gst.Totals([Item(1, 1, 5)], interState: false);

        Assert.Equal(0.03m, totals.Cgst);
        Assert.Equal(0.02m, totals.Sgst);
        Assert.Equal(1.05m, totals.Total);
    }

    [Fact]
    public void RoundsToThePaisa() =>
        // 3 × ₹33.33 at 18% is ₹17.9982 of tax
        Assert.Equal(new GstTotals(99.99m, 0, 0, 18, 117.99m), Gst.Totals([Item(33.33m, 3, 18)], interState: true));

    [Fact]
    public void TreatsAZeroRateItemAsTaxFree() =>
        Assert.Equal(new GstTotals(199, 0, 0, 0, 199), Gst.Totals([Item(99.5m, 2, 0)], interState: false));

    [Fact]
    public void IsAllZeros_ForAnInvoiceWithNoItems() =>
        Assert.Equal(new GstTotals(0, 0, 0, 0, 0), Gst.Totals([], interState: false));

    [Theory]
    [InlineData("Gujarat", "Maharashtra", true)]
    [InlineData("Maharashtra", "Maharashtra", false)]
    [InlineData(null, "Maharashtra", false)]
    [InlineData("", "Maharashtra", false)]
    [InlineData("Gujarat", null, false)]
    public void IsInterState_OnlyWhenBothStatesAreKnownAndDiffer(string? customerState, string? businessState, bool expected) =>
        Assert.Equal(expected, Gst.IsInterState(customerState, businessState));

    private static InvoiceItem Item(decimal price, int quantity, decimal gstRate) =>
        new() { Name = "Item", Price = price, Quantity = quantity, GstRate = gstRate };
}
