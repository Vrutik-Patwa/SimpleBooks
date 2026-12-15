import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forecast } from "./forecast";

const invoice = (date, amount, items = []) => ({ date, amount, items });
const rising = [
  invoice("2026-09-10", 1000),
  invoice("2026-10-10", 2000),
  invoice("2026-11-10", 3000),
];

describe("forecast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 14, 12));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits for three full months of sales", () => {
    const invoices = [invoice("2026-10-05", 1000), invoice("2026-11-05", 1000)];
    expect(forecast({ invoices, products: [] })).toBeNull();
  });

  it("carries a steady rise on into the next three months", () => {
    const { sales } = forecast({ invoices: rising, products: [] });
    expect(sales.past.map((m) => [m.key, m.amount])).toEqual([
      ["2026-09", 1000],
      ["2026-10", 2000],
      ["2026-11", 3000],
    ]);
    expect(sales.ahead.map((m) => [m.key, m.expected])).toEqual([
      ["2026-12", 4000],
      ["2027-01", 5000],
      ["2027-02", 6000],
    ]);
    expect(sales.slope).toBe(1000);
  });

  it("doesn't count the months before the first invoice as zero sales", () => {
    const invoices = ["2026-09-03", "2026-10-03", "2026-11-03"].map((date) =>
      invoice(date, 1500),
    );
    const { sales } = forecast({ invoices, products: [] });
    expect(sales.past).toHaveLength(3);
    expect(sales.ahead[0].expected).toBe(1500);
  });

  it("never expects this month to end below what is already billed", () => {
    const invoices = [...rising, invoice("2026-12-02", 4500)];
    const [thisMonth] = forecast({ invoices, products: [] }).sales.ahead;
    expect(thisMonth).toMatchObject({
      key: "2026-12",
      soFar: 4500,
      expected: 4500,
      low: 4500,
    });
  });

  it("gives a likely range around the estimate when months are uneven", () => {
    const invoices = [
      invoice("2026-09-10", 1000),
      invoice("2026-10-10", 3000),
      invoice("2026-11-10", 2000),
    ];
    const [next] = forecast({ invoices, products: [] }).sales.ahead;
    expect(next.expected).toBe(3000);
    expect(next.low).toBeLessThan(next.expected);
    expect(next.high).toBeGreaterThan(next.expected);
    expect(next.expected - next.low).toBeCloseTo(next.high - next.expected);
  });

  it("works out what to order for the next 30 days, most urgent first", () => {
    const sale = (date, productId, qty) =>
      invoice(date, 100, [{ productId, qty }]);
    const invoices = [
      sale("2026-09-10", "ink", 10),
      sale("2026-10-10", "ink", 20),
      sale("2026-11-10", "ink", 30),
      sale("2026-09-11", "pens", 30),
      sale("2026-10-11", "pens", 15),
    ];
    const products = [
      { id: "ink", name: "Printer Ink", stock: 10, min: 5 },
      { id: "files", name: "Files", stock: 50, min: 5 },
      { id: "paper", name: "Paper", stock: 0, min: 2 },
      { id: "pens", name: "Pens", stock: 5, min: 0 },
    ];
    const { needs } = forecast({ invoices, products });
    expect(
      needs.map(({ id, need, daysLeft, order }) => ({
        id,
        need,
        daysLeft,
        order,
      })),
    ).toEqual([
      // Out of stock: top it up to the low stock alert
      { id: "paper", need: 0, daysLeft: 0, order: 2 },
      // Selling 10 more each month: 40 next month, and 10 in stock lasts 7 days
      { id: "ink", need: 40, daysLeft: 7, order: 35 },
      // Not selling
      { id: "files", need: 0, daysLeft: Infinity, order: 0 },
      // Sales falling to nothing: no negative need
      { id: "pens", need: 0, daysLeft: Infinity, order: 0 },
    ]);
  });
});
