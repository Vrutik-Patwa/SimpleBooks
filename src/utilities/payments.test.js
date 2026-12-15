import { describe, expect, it } from "vitest";
import { balanceOf, customerDue, paidOf, statement, withPayments } from "./payments";

const pay = (date, amount, mode = "UPI") => ({ id: `${date}-${amount}`, date, amount, mode });

describe("paidOf and balanceOf", () => {
  it("add up part payments to the paisa", () => {
    const invoice = { amount: 10030, payments: [pay("2026-12-10", 5000), pay("2026-12-12", 0.1), pay("2026-12-13", 0.2)] };
    expect(paidOf(invoice)).toBe(5000.3);
    expect(balanceOf(invoice)).toBe(5029.7);
  });

  it("treat an invoice without payments as unpaid", () => {
    expect(paidOf({ amount: 500 })).toBe(0);
    expect(balanceOf({ amount: 500, payments: [] })).toBe(500);
  });

  it("never owe less than nothing after an invoice is edited down", () => {
    expect(balanceOf({ amount: 3000, payments: [pay("2026-12-10", 5000)] })).toBe(0);
  });
});

describe("withPayments", () => {
  it("turns an old paid invoice into one payment of the whole amount", () => {
    expect(withPayments({ id: "INV-1", date: "2026-11-02", amount: 1180, paid: true })).toEqual({
      id: "INV-1",
      date: "2026-11-02",
      amount: 1180,
      payments: [{ id: "INV-1-1", date: "2026-11-02", amount: 1180, mode: "Other" }],
    });
  });

  it("gives an old unpaid invoice no payments and leaves new invoices alone", () => {
    expect(withPayments({ id: "INV-2", amount: 50, paid: false })).toEqual({
      id: "INV-2",
      amount: 50,
      payments: [],
    });
    const current = { id: "INV-3", amount: 50, payments: [pay("2026-12-01", 20)] };
    expect(withPayments(current)).toBe(current);
  });
});

describe("customers", () => {
  const customer = { id: "c1", name: "Mehta Stores", balance: 1000 };
  const invoices = [
    { id: "INV-2", customerId: "c1", date: "2026-12-05", amount: 2000, payments: [pay("2026-12-05", 500, "Cash")] },
    { id: "INV-1", customerId: "c1", date: "2026-12-01", amount: 3000, payments: [pay("2026-12-08", 3000)] },
    { id: "INV-9", customerId: "c2", date: "2026-12-02", amount: 99999, payments: [] },
  ];

  it("owe their opening balance plus what is due on each invoice", () => {
    expect(customerDue(customer, invoices)).toBe(2500);
  });

  it("get a statement in date order with a running balance", () => {
    const result = statement(customer, invoices);
    expect(result.rows.map((r) => [r.date, r.invoice, r.debit ?? -r.credit, r.balance])).toEqual([
      ["2026-12-01", "INV-1", 3000, 4000],
      ["2026-12-05", "INV-2", 2000, 6000],
      ["2026-12-05", "INV-2", -500, 5500],
      ["2026-12-08", "INV-1", -3000, 2500],
    ]);
    expect(result).toMatchObject({ opening: 1000, billed: 5000, received: 3500, balance: 2500 });
    expect(result.rows[2]).toMatchObject({ mode: "Cash" });
  });
});
