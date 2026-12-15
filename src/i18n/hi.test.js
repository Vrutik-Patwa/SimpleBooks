import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import hi from "./hi";
import { setLanguage, t } from "./index";
import { PAYMENT_MODES } from "../utilities/payments";
import { askAssistant, suggestions } from "../utilities/assistant";

const sourceFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    const isSource = /\.jsx?$/.test(entry.name) && !/\.test\.jsx?$/.test(entry.name);
    return isSource && entry.name !== "hi.js" ? [path] : [];
  });

const source = sourceFiles(fileURLToPath(new URL("..", import.meta.url)))
  .map((file) => readFileSync(file, "utf8"))
  .join("\n");

const unquote = (quote, body) => {
  if (quote === "`") return body;
  const doubleQuoted = quote === "'" ? body.replace(/\\'/g, "'").replace(/"/g, '\\"') : body;
  return JSON.parse(`"${doubleQuoted}"`);
};

// Every t("...") whose first argument is a plain string
const literalKeys = [
  ...source.matchAll(/\bt\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1\s*[,)]/g),
].map(([, quote, body]) => unquote(quote, body));

// Passed to t() in a variable, so the scan above can't see them
const keysFromData = [
  // Invoice status and the invoice filters
  "All",
  "Paid",
  "Part paid",
  "Pending",
  "Overdue",
  ...PAYMENT_MODES,
  // Menus and page titles
  "Home",
  "Features",
  "Dashboard",
  "Invoices",
  "Inventory",
  "Customers",
  "Suppliers",
  "Profile",
  "Pricing",
  "Sign in",
  "Sign up",
  "Page not found",
  // Form fields on the Customers, Suppliers and Inventory pages
  "Customer name",
  "Company name",
  "Phone",
  "Email",
  "State",
  "GSTIN (optional)",
  "Opening balance (₹)",
  "Supplier name",
  "Contact person",
  "Amount you owe (₹)",
  "Product name",
  "SKU",
  "Price before GST (₹)",
  "GST rate (%)",
  "HSN code (optional)",
  "Quantity in stock",
  "Low stock alert at",
  "Your changes could not be saved in this browser.",
];

const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

describe("Hindi dictionary", () => {
  it("finds the text passed to t()", () => {
    expect(literalKeys.length).toBeGreaterThan(400);
    expect(literalKeys).toContain('Price "{value}" is not a number');
    expect(literalKeys).toContain("Don't have an account?");
  });

  it("has Hindi for every text shown", () => {
    const missing = [...new Set([...literalKeys, ...keysFromData])].filter((key) => !(key in hi));
    expect(missing).toEqual([]);
  });

  it("has nothing for text the app no longer shows", () => {
    const unused = Object.keys(hi).filter(
      (key) => ![JSON.stringify(key), `'${key}'`, `\`${key}\``].some((q) => source.includes(q)),
    );
    expect(unused).toEqual([]);
  });

  it("keeps the same placeholders in every translation", () => {
    const changed = Object.entries(hi).filter(
      ([english, hindi]) =>
        !hindi.trim() || placeholders(english).join() !== placeholders(hindi).join(),
    );
    expect(changed).toEqual([]);
  });
});

describe("t", () => {
  afterEach(() => {
    setLanguage("en");
    vi.restoreAllMocks();
  });

  it("returns the English text, with placeholders filled", () => {
    expect(t("Cancel")).toBe("Cancel");
    expect(t("Paid {amount}", { amount: "₹500" })).toBe("Paid ₹500");
  });

  it("translates to Hindi, with placeholders filled", () => {
    setLanguage("hi");
    expect(t("Cancel")).toBe("रद्द करें");
    expect(t("Paid {amount}", { amount: "₹500" })).toBe("जमा ₹500");
    expect(t("Statement for {name}", { name: "Asha" })).toBe("Asha का खाता विवरण");
  });

  it("falls back to English and warns when Hindi is missing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    setLanguage("hi");
    expect(t("Not in the dictionary")).toBe("Not in the dictionary");
    expect(warn).toHaveBeenCalledWith('No hi translation for "Not in the dictionary"');
  });

  it("treats an unknown language as English", () => {
    setLanguage("fr");
    expect(t("Cancel")).toBe("Cancel");
  });
});

describe("Hindi assistant", () => {
  afterEach(() => setLanguage("en"));

  it("answers each suggestion with its own topic", async () => {
    setLanguage("hi");
    const data = { customers: [], suppliers: [], products: [], invoices: [] };
    const answers = await Promise.all(suggestions().map((q) => askAssistant(q, data)));
    expect(answers).toEqual([
      "किसी पर आपका बकाया नहीं है।",
      "कोई इनवॉइस ओवरड्यू नहीं है।",
      "स्टॉक में कुछ भी कम नहीं है।",
      "आपको किसी सप्लायर का कुछ नहीं देना है।",
    ]);
  });
});
