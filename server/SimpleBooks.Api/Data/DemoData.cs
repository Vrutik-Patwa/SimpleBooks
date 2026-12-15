using SimpleBooks.Api.Domain;

namespace SimpleBooks.Api.Data;

// The sample shop from client/src/context/DataContext.jsx. Dates count from today,
// so the demo never looks out of date.
public static class DemoData
{
    public static Business Create(DateOnly today)
    {
        var business = new Business
        {
            Name = "Shree Office Supplies",
            Address = "12 MG Road, Pune",
            Phone = "+91 98765 43210",
            Email = "billing@example.com",
            Gstin = "27ABCDE1234F1Z5",
            State = "Maharashtra",
            // "example" is not a real UPI handle, so scanning the sample QR can't pay anyone
            UpiId = "shreeoffice@example",
        };

        var johnDoe = Customer("John Doe", "Winston", "+91 88899 90000");
        var sharma = Customer("Sharma Traders", "Sharma Traders", "+91 90000 00002");
        var mehta = Customer("Mehta Stores", "Mehta Stores", "+91 90000 00003");
        var rao = Customer("Rao Electricals", "Rao Electricals", "+91 90000 00005");
        business.Customers.AddRange([johnDoe, sharma, mehta, rao]);

        business.Suppliers.AddRange(
        [
            new Supplier { Name = "Apex Paper Co.", Contact = "Suresh Nair", Phone = "+91 90000 00011", Payable = 12500 },
            new Supplier { Name = "Bright Inks", Contact = "Neha Jain", Phone = "+91 90000 00012" },
        ]);

        var paper = Product("A4 Paper Ream", "PAP-A4", "4802", stock: 84, lowStockAlert: 20, price: 320);
        var ink = Product("Printer Ink", "INK-BK", "3215", stock: 3, lowStockAlert: 10, price: 650);
        var stapler = Product("Stapler", "STP-01", "8472", stock: 0, lowStockAlert: 5, price: 120);
        var chair = Product("Office Chair", "CHR-01", "9401", stock: 12, lowStockAlert: 3, price: 2000);
        business.Products.AddRange([paper, ink, stapler, chair]);

        // Paid invoices from the six months before, oldest first
        (int DaysAgo, Customer Customer, (Product, int)[] Lines)[] history =
        [
            (190, sharma, [(paper, 20), (stapler, 8)]),
            (178, mehta, [(ink, 6), (chair, 1)]),
            (170, rao, [(paper, 10)]),
            (160, sharma, [(paper, 24), (stapler, 6)]),
            (150, johnDoe, [(chair, 2)]),
            (140, mehta, [(paper, 10), (ink, 8)]),
            (130, rao, [(paper, 12), (ink, 3)]),
            (118, sharma, [(paper, 20), (stapler, 10)]),
            (108, mehta, [(ink, 4), (chair, 1)]),
            (100, sharma, [(paper, 25), (stapler, 9)]),
            (90, johnDoe, [(chair, 2), (ink, 4)]),
            (80, mehta, [(paper, 13), (ink, 5)]),
            (70, sharma, [(paper, 26), (stapler, 12)]),
            (60, rao, [(paper, 14), (ink, 4)]),
            (50, mehta, [(ink, 6), (chair, 2)]),
            (40, sharma, [(paper, 22), (stapler, 14)]),
            (32, mehta, [(ink, 12), (chair, 1)]),
            (27, johnDoe, [(paper, 12), (chair, 2)]),
        ];
        string[] modes = [PaymentModes.Upi, PaymentModes.BankTransfer, PaymentModes.Upi, PaymentModes.Cash, PaymentModes.Cheque];
        for (var n = 0; n < history.Length; n++)
        {
            var (daysAgo, customer, lines) = history[n];
            var invoice = AddInvoice($"INV-{1023 + n}", customer, daysAgo, dueInDays: 15 - daysAgo, lines);
            Pay(invoice, daysAgo - 5, modes[n % modes.Length]);
        }

        AddInvoice("INV-1041", rao, daysAgo: 24, dueInDays: -10, [(paper, 10)]);

        var sharmaInvoice = AddInvoice("INV-1042", sharma, daysAgo: 6, dueInDays: 8, [(paper, 30), (stapler, 20)]);
        Pay(sharmaInvoice, daysAgo: 2, PaymentModes.BankTransfer, reference: "NEFT N348260012345");

        var mehtaInvoice = AddInvoice("INV-1043", mehta, daysAgo: 4, dueInDays: 10, [(ink, 10), (chair, 1)]);
        Pay(mehtaInvoice, daysAgo: 1, PaymentModes.Upi, amount: 5000, reference: "434812345678");

        AddInvoice("INV-1044", johnDoe, daysAgo: 3, dueInDays: 14, [(chair, 1)]);

        return business;

        Invoice AddInvoice(string number, Customer customer, int daysAgo, int dueInDays, (Product Product, int Quantity)[] lines)
        {
            var invoice = new Invoice
            {
                Number = number,
                Customer = customer,
                CustomerName = customer.Name,
                Date = today.AddDays(-daysAgo),
                DueDate = today.AddDays(dueInDays),
            };
            invoice.Items.AddRange(lines.Select((line, index) => new InvoiceItem
            {
                Line = index + 1,
                ProductId = line.Product.Id,
                Name = line.Product.Name,
                Hsn = line.Product.Hsn,
                Price = line.Product.Price,
                GstRate = line.Product.GstRate,
                Quantity = line.Quantity,
            }));
            invoice.UpdateTotals();
            business.Invoices.Add(invoice);
            return invoice;
        }

        // Without an amount, pays whatever is left
        void Pay(Invoice invoice, int daysAgo, string mode, decimal? amount = null, string? reference = null) =>
            invoice.Payments.Add(new Payment
            {
                Date = today.AddDays(-daysAgo),
                Amount = amount ?? invoice.Balance,
                Mode = mode,
                Reference = reference,
            });
    }

    private static Customer Customer(string name, string company, string phone) =>
        new() { Name = name, Company = company, Phone = phone };

    // The id is set here so invoice items can point at the product before it's saved
    private static Product Product(string name, string sku, string hsn, int stock, int lowStockAlert, decimal price) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            Name = name,
            Sku = sku,
            Hsn = hsn,
            Stock = stock,
            LowStockAlert = lowStockAlert,
            Price = price,
            GstRate = 18,
        };
}
