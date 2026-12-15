import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import { invoiceCsv } from "./invoiceCsv";

const customers = [
  {
    id: "c1",
    name: "Asha Traders",
    state: "Maharashtra",
    gstin: "27ABCDE1234F1Z5",
  },
  { id: "c2", name: "Ravi Stores", state: "Gujarat" },
];
const products = [
  {
    id: "p1",
    name: "Printer Ink",
    sku: "INK-01",
    price: 500,
    gstRate: 18,
    hsn: "8443",
  },
  { id: "p2", name: "Stapler", sku: "STP-02", price: 120, gstRate: 5 },
];
const csv = invoiceCsv({
  customers,
  products,
  profile: { state: "Maharashtra" },
});

const HEADER =
  "Invoice number,Issued,Due,Customer,Paid,Product,Quantity,Price before GST,GST rate,Invoice total";
const read = (lines, saved = []) =>
  csv.read(parseCsv([HEADER, ...lines].join("\n")), saved);

describe("invoiceCsv", () => {
  it("joins rows with the same invoice number and works out the total again", () => {
    const plan = read([
      "INV-1,2026-12-01,2026-12-15,Asha Traders,No,Printer Ink,2,,,999",
      "INV-1,2026-12-01,2026-12-15,Asha Traders,No,STP-02,1,,,999",
    ]);
    expect(plan).toMatchObject({ added: 1, left: 0, problems: [] });
    expect(plan.records).toHaveLength(1);

    const [invoice] = plan.records;
    expect(invoice).toMatchObject({
      id: "INV-1",
      customerId: "c1",
      customerGstin: "27ABCDE1234F1Z5",
      interState: false,
      date: "2026-12-01",
      due: "2026-12-15",
      payments: [],
    });
    expect(
      invoice.items.map((i) => [i.productId, i.qty, i.price, i.gstRate]),
    ).toEqual([
      ["p1", 2, 500, 18],
      ["p2", 1, 120, 5],
    ]);
    // ₹1,000 + 18% and ₹120 + 5%, not the 999 in the file
    expect(invoice.amount).toBe(1306);
  });

  it("marks a customer in another state for IGST", () => {
    const [invoice] = read([
      "INV-2,2026-12-01,,Ravi Stores,No,Printer Ink,1,,,",
    ]).records;
    expect(invoice).toMatchObject({ interState: true, amount: 590 });
  });

  it("reads dates the way Excel saves them in India", () => {
    const [invoice] = read([
      "INV-3,31/12/26,05-01-2027,Ravi Stores,Yes,Stapler,1,,,",
    ]).records;
    expect(invoice).toMatchObject({ date: "2026-12-31", due: "2027-01-05" });
    // "Yes" in the Paid column: one payment of the whole ₹120 + 5%
    expect(invoice.payments).toEqual([
      { id: "INV-3-import", date: "2026-12-31", amount: 126, mode: "Other" },
    ]);
  });

  it("uses the price and GST rate in the file over the product's", () => {
    const [invoice] = read([
      'INV-4,2026-12-01,,Asha Traders,,Printer Ink,1,"₹450.50",12%,',
    ]).records;
    expect(invoice.items[0]).toMatchObject({ price: 450.5, gstRate: 12 });
    expect(invoice.amount).toBe(504.56);
    // No due date in the file: due on the day it was issued
    expect(invoice.due).toBe("2026-12-01");
  });

  it("leaves out the whole invoice when any of its rows has a problem", () => {
    const plan = read([
      "INV-5,2026-12-01,,Asha Traders,No,Printer Ink,1,,,",
      "INV-5,2026-12-01,,Asha Traders,No,Laptop,1,,,",
      "INV-6,2026-02-30,,Ravi Stores,No,Stapler,1,,,",
      "INV-7,2026-12-01,,Nobody,No,Stapler,1,,,",
      "INV-8,2026-12-01,,Ravi Stores,No,Stapler,1.5,,,",
      ",2026-12-01,,Ravi Stores,No,Stapler,1,,,",
    ]);
    expect(plan).toMatchObject({ added: 0, updated: 0, left: 5 });
    expect(plan.records).toEqual([]);
    expect(plan.problems).toEqual([
      'Row 3: No product called "Laptop". Add it on the Inventory page first',
      'Row 4: Issued date "2026-02-30" is not a date like 2026-12-31 or 31-12-2026',
      'Row 5: No customer called "Nobody". Add them on the Customers page first',
      "Row 6: Quantity should be a whole number, 1 or more",
      "Row 7: Invoice number is missing",
    ]);
  });

  it("keeps the saved due date and payments when the file leaves those columns out", () => {
    const payments = [{ id: "p1", date: "2026-12-05", amount: 590, mode: "UPI" }];
    const plan = csv.read(
      parseCsv(
        "Invoice number,Issued,Customer,Product,Quantity\n" +
          "INV-1,2026-12-01,Asha Traders,Printer Ink,1",
      ),
      [{ id: "INV-1", payments, due: "2026-12-20" }],
    );
    expect(plan).toMatchObject({ added: 0, updated: 1 });
    expect(plan.records[0]).toMatchObject({ payments, due: "2026-12-20" });
  });

  it("reads part payments from the Amount paid column", () => {
    const header = "Invoice number,Issued,Customer,Amount paid,Product,Quantity";
    const saved = [
      {
        id: "INV-12",
        payments: [
          { id: "p1", date: "2026-12-02", amount: 90, mode: "Cash" },
          { id: "p2", date: "2026-12-04", amount: 500, mode: "UPI" },
        ],
      },
    ];
    const plan = csv.read(
      parseCsv(
        [
          header,
          'INV-10,2026-12-01,Asha Traders,"₹200",Printer Ink,1',
          'INV-11,2026-12-01,Asha Traders,"1,000",Printer Ink,1',
          "INV-12,2026-12-01,Asha Traders,590,Printer Ink,1",
          "INV-13,2026-12-01,Asha Traders,abc,Printer Ink,1",
        ].join("\n"),
      ),
      saved,
    );
    const [part, more, same] = plan.records;
    expect(part.payments).toEqual([
      { id: "INV-10-import", date: "2026-12-01", amount: 200, mode: "Other" },
    ]);
    // More than the ₹590 total only pays the total
    expect(more.payments[0].amount).toBe(590);
    // The same amount as the saved payments keeps their dates and modes
    expect(same.payments).toBe(saved[0].payments);
    expect(plan.problems).toEqual(['Row 5: Amount paid "abc" is not a number']);
  });

  it("reads its own export back to the same invoices", () => {
    const invoices = read([
      "INV-1,2026-12-01,2026-12-15,Asha Traders,Yes,Printer Ink,2,,,",
      "INV-1,2026-12-01,2026-12-15,Asha Traders,Yes,Stapler,3,,,",
      "INV-2,2026-12-03,2026-12-18,Ravi Stores,No,Stapler,1,,,",
    ]).records;
    const file = csv.write(invoices).map((row) => row.map(String));

    const plan = csv.read(file, invoices);
    expect(plan).toMatchObject({ added: 0, updated: 2, left: 0 });
    expect(plan.records).toEqual(invoices);
  });
});
