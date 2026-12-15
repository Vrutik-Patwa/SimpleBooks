import { describe, expect, it } from "vitest";
import { gstTotals, isInterState } from "./gst";

const items = [
  { price: 100, qty: 2, gstRate: 18 },
  { price: 50, qty: 1, gstRate: 5 },
];

describe("gstTotals", () => {
  it("splits the tax into CGST and SGST for a customer in the same state", () => {
    expect(gstTotals(items, false)).toEqual({
      taxable: 250,
      cgst: 19.25,
      sgst: 19.25,
      igst: 0,
      total: 288.5,
    });
  });

  it("charges IGST instead for a customer in another state", () => {
    expect(gstTotals(items, true)).toEqual({
      taxable: 250,
      cgst: 0,
      sgst: 0,
      igst: 38.5,
      total: 288.5,
    });
  });

  it("keeps CGST and SGST adding up to the tax when it doesn't split evenly", () => {
    // 5% of ₹1 is 5 paise
    const { cgst, sgst, total } = gstTotals(
      [{ price: 1, qty: 1, gstRate: 5 }],
      false,
    );
    expect(cgst + sgst).toBeCloseTo(0.05, 10);
    expect(Math.abs(cgst - sgst)).toBeLessThanOrEqual(0.01);
    expect(total).toBe(1.05);
  });

  it("rounds to the paisa", () => {
    // 3 × ₹33.33 at 18% is ₹17.9982 of tax
    expect(gstTotals([{ price: 33.33, qty: 3, gstRate: 18 }], true)).toEqual({
      taxable: 99.99,
      cgst: 0,
      sgst: 0,
      igst: 18,
      total: 117.99,
    });
  });

  it("reads quantities typed into the form as text", () => {
    expect(gstTotals([{ price: 10, qty: "3", gstRate: 18 }], false).total).toBe(
      35.4,
    );
  });

  it("treats an item without a GST rate as tax-free", () => {
    expect(gstTotals([{ price: 99.5, qty: 2 }], false)).toMatchObject({
      taxable: 199,
      total: 199,
    });
  });

  it("is all zeros for an invoice with no items", () => {
    expect(gstTotals([], false)).toEqual({
      taxable: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: 0,
    });
  });
});

describe("isInterState", () => {
  const profile = { state: "Maharashtra" };

  it("is true for a customer in another state", () => {
    expect(isInterState({ state: "Gujarat" }, profile)).toBe(true);
  });

  it("is false for a customer in the same state", () => {
    expect(isInterState({ state: "Maharashtra" }, profile)).toBe(false);
  });

  it("is false when either state is missing", () => {
    expect(isInterState({}, profile)).toBe(false);
    expect(isInterState(undefined, profile)).toBe(false);
    expect(isInterState({ state: "Gujarat" }, {})).toBe(false);
  });
});
