import { describe, expect, it } from "vitest";
import { formatCurrency, formatEstimate } from "./formatCurrency";

describe("formatCurrency", () => {
  it("shows rupees and paise with Indian digit grouping", () => {
    expect(formatCurrency(1234567.5)).toBe("₹12,34,567.50");
  });
});

describe("formatEstimate", () => {
  it("rounds to the nearest hundred and drops the paise", () => {
    expect(formatEstimate(123456.78)).toBe("₹1,23,500");
    expect(formatEstimate(149)).toBe("₹100");
  });
});
