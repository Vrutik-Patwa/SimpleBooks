import { describe, expect, it } from "vitest";
import {
  fromCustomer,
  fromImportedInvoice,
  fromInvoice,
  fromOldData,
  fromProduct,
  toCustomer,
  toInvoice,
  toProduct,
  toSubscription,
} from "./convert";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const id = "0193b6a2-4c1d-7e2f-8a3b-5c6d7e8f9a0b";

describe("converting records", () => {
  it("gives customers the app's field names and empty text instead of null, and back", () => {
    const customer = toCustomer({
      id,
      name: "Mehta Stores",
      company: null,
      phone: "+91 90000 00003",
      email: null,
      gstin: null,
      state: "Gujarat",
      openingBalance: 250,
      due: 5280,
    });

    expect(customer).toEqual({
      id,
      name: "Mehta Stores",
      company: "",
      phone: "+91 90000 00003",
      email: "",
      gstin: "",
      state: "Gujarat",
      balance: 250,
    });
    expect(fromCustomer(customer)).toEqual({
      id,
      name: "Mehta Stores",
      company: "",
      phone: "+91 90000 00003",
      email: "",
      gstin: "",
      state: "Gujarat",
      openingBalance: 250,
    });
  });

  it("leaves out ids that were made in the browser", () => {
    expect(fromCustomer({ id: "c1", name: "Mehta Stores", phone: "+91 90000 00003" }).id).toBeUndefined();
    expect(fromProduct({ id: "1702345678901", name: "Pen", sku: "PEN", price: "25" }).id).toBeUndefined();
  });

  it("calls the low stock alert min, as the app does", () => {
    const product = toProduct({ id, name: "Pen", sku: "PEN", hsn: null, price: 25, gstRate: 18, stock: 40, lowStockAlert: 10 });

    expect(product).toMatchObject({ hsn: "", min: 10 });
    expect(fromProduct({ ...product, price: "25", stock: "40", min: "10" })).toMatchObject({
      price: 25,
      stock: 40,
      lowStockAlert: 10,
    });
  });

  it("knows an invoice by its number, and keeps the server's id for saving it", () => {
    const invoice = toInvoice({
      id,
      number: "INV-1043",
      customerId: "c3-id",
      customerName: "Mehta Stores",
      customerGstin: null,
      customerState: null,
      interState: false,
      date: "2026-12-11",
      dueDate: "2026-12-25",
      total: 10030,
      items: [{ line: 1, productId: null, name: "Printer Ink", hsn: "3215", price: 650, gstRate: 18, quantity: 10 }],
      payments: [{ id: "pay-1", date: "2026-12-14", amount: 5000, mode: "UPI", reference: null }],
    });

    expect(invoice).toMatchObject({ id: "INV-1043", serverId: id, due: "2026-12-25", amount: 10030 });
    expect(invoice.items[0]).toEqual({ productId: "", name: "Printer Ink", price: 650, gstRate: 18, hsn: "3215", qty: 10 });
    expect(invoice.payments[0].reference).toBe("");
    expect(fromInvoice({ ...invoice, items: [{ ...invoice.items[0], productId: "p2-id", qty: "3" }] })).toEqual({
      customerId: "c3-id",
      dueDate: "2026-12-25",
      items: [{ productId: "p2-id", quantity: 3 }],
    });
  });

  it("sends an imported invoice with its own number and prices, and what has been paid", () => {
    expect(
      fromImportedInvoice({
        id: "A/2026/7",
        customerId: "c2-id",
        date: "2026-11-02",
        due: "2026-11-17",
        items: [{ productId: "p1-id", qty: 5, price: "300", gstRate: 5 }],
        amount: 1575,
        payments: [{ amount: 500 }, { amount: 75.5 }],
      }),
    ).toEqual({
      number: "A/2026/7",
      customerId: "c2-id",
      date: "2026-11-02",
      dueDate: "2026-11-17",
      items: [{ productId: "p1-id", quantity: 5, price: 300, gstRate: 5 }],
      amountPaid: 575.5,
    });
  });

  it("reads a free plan and a paid one", () => {
    expect(toSubscription({ plan: "free", planPeriod: null, billing: "stripe" })).toEqual({
      plan: "free",
      billing: "stripe",
    });
    expect(
      toSubscription({ plan: "pro", planPeriod: "yearly", planSince: "2026-12-01", planVia: "demo", billing: "demo" }),
    ).toEqual({
      plan: "pro",
      period: "yearly",
      since: "2026-12-01",
      via: "demo",
      billing: "demo",
    });
  });
});

describe("fromOldData", () => {
  const old = {
    profile: { businessName: "Shree Office Supplies", address: "12 MG Road, Pune", phone: "+91 98765 43210", state: "Maharashtra" },
    staff: [{ id: "u1", name: "Owner", email: "owner@example.com", role: "admin" }],
    customers: [{ id: "c3", name: "Mehta Stores", phone: "+91 90000 00003", balance: 0 }],
    suppliers: [{ id: "s1", name: "Apex Paper Co.", phone: "+91 90000 00011", payable: 12500 }],
    products: [{ id: "p2", name: "Printer Ink", sku: "INK-BK", price: 650, gstRate: 18, stock: 3, min: 10 }],
    invoices: [
      {
        id: "INV-1001",
        customerId: "c3",
        customer: "Mehta Stores",
        date: "2026-06-01",
        due: "",
        items: [{ productId: "p2", name: "Printer Ink", price: 650, gstRate: 18, qty: 2 }],
        amount: 1534,
        paid: true,
      },
    ],
  };

  it("gives every record a new id that its invoices still point at", () => {
    const backup = fromOldData(old);
    const [customer] = backup.customers;
    const [product] = backup.products;
    const [invoice] = backup.invoices;

    expect(backup.business).toMatchObject({ name: "Shree Office Supplies", state: "Maharashtra" });
    expect(customer.id).toMatch(GUID);
    expect(product).toMatchObject({ id: expect.stringMatching(GUID), lowStockAlert: 10 });
    expect(invoice).toMatchObject({ number: "INV-1001", customerId: customer.id, customerName: "Mehta Stores" });
    expect(invoice.items[0]).toMatchObject({ line: 1, productId: product.id, quantity: 2 });
  });

  it("turns an old paid flag into a payment, and uses the issue date when there's no due date", () => {
    const [invoice] = fromOldData(old).invoices;

    expect(invoice.dueDate).toBe("2026-06-01");
    expect(invoice.payments).toEqual([{ date: "2026-06-01", amount: 1534, mode: "Other", reference: undefined }]);
  });
});
