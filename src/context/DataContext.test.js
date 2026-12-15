import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { statusOf } from "./DataContext";

const invoice = (due, ...paid) => ({
  amount: 1000,
  due,
  payments: paid.map((amount, n) => ({ id: String(n), date: "2026-12-01", amount, mode: "UPI" })),
});

describe("statusOf", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 14, 12));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is Paid once payments cover the total, even after the due date", () => {
    expect(statusOf(invoice("2026-11-01", 400, 600))).toBe("Paid");
  });

  it("is Pending up to and including the due date", () => {
    expect(statusOf(invoice("2026-12-14"))).toBe("Pending");
    expect(statusOf(invoice("2027-01-10"))).toBe("Pending");
  });

  it("is Part paid before the due date when some of it is paid", () => {
    expect(statusOf(invoice("2026-12-20", 400))).toBe("Part paid");
  });

  it("is Overdue from the day after the due date, part paid or not", () => {
    expect(statusOf(invoice("2026-12-13"))).toBe("Overdue");
    expect(statusOf(invoice("2026-12-13", 400))).toBe("Overdue");
  });
});
