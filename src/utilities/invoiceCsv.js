import { readRows, same } from "./csv";
import { gstTotals, isInterState } from "./gst";
import { balanceOf, paidOf } from "./payments";
import { t } from "../i18n";

const COLUMNS = [
  { name: "id", label: "Invoice number" },
  { name: "date", label: "Issued" },
  { name: "due", label: "Due" },
  { name: "customer", label: "Customer" },
  { name: "paid", label: "Paid" },
  { name: "amountPaid", label: "Amount paid" },
  { name: "product", label: "Product" },
  { name: "qty", label: "Quantity" },
  { name: "price", label: "Price before GST" },
  { name: "gstRate", label: "GST rate" },
  { name: "amount", label: "Invoice total" },
];

const REQUIRED = ["id", "date", "customer", "product", "qty"];

// 2026-12-31, or day first (31-12-2026, 31/12/26) the way Excel saves dates in India
const parseDate = (text) => {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  const dayFirst = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(text);
  const parts = iso
    ? [iso[1], iso[2], iso[3]]
    : dayFirst && [dayFirst[3], dayFirst[2], dayFirst[1]];
  if (!parts) return null;
  const [year, month, day] = parts.map(Number);
  const date = new Date(year < 100 ? 2000 + year : year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day
    ? date.toLocaleDateString("en-CA")
    : null;
};

const toNumber = (text) => Number(text.replace(/[₹,%\s]/g, ""));

const given = (text) => text !== undefined && text !== "";

// "Amount paid" wins over the older Yes/No "Paid" column. With neither, saved payments stay,
// and so do they when the file agrees with them, because they hold the dates and modes.
const paymentsFor = ({ id, date, amount, paid, amountPaid }, saved) => {
  const kept = saved?.payments ?? [];
  const wanted = given(amountPaid)
    ? Math.min(amountPaid, amount)
    : given(paid)
      ? /^(yes|y|true|1|paid)$/i.test(paid)
        ? amount
        : 0
      : null;
  if (wanted === null || wanted === paidOf({ payments: kept })) return kept;
  return wanted > 0 ? [{ id: `${id}-import`, date, amount: wanted, mode: "Other" }] : [];
};

// One row per item. Rows with the same invoice number make up one invoice.
// The total is worked out again from the items, so the "Invoice total" column is only for reading.
export const invoiceCsv = ({ customers, products, profile }) => {
  const readLine = (values) => {
    const date = parseDate(values.date);
    if (!date)
      throw new Error(
        t('Issued date "{value}" is not a date like 2026-12-31 or 31-12-2026', {
          value: values.date,
        }),
      );
    const due = values.due ? parseDate(values.due) : null;
    if (values.due && !due)
      throw new Error(
        t('Due date "{value}" is not a date like 2026-12-31 or 31-12-2026', {
          value: values.due,
        }),
      );
    const customer = customers.find((c) => same(c.name, values.customer));
    if (!customer)
      throw new Error(
        t('No customer called "{name}". Add them on the Customers page first', {
          name: values.customer,
        }),
      );
    const product = products.find(
      (p) => same(p.name, values.product) || same(p.sku, values.product),
    );
    if (!product)
      throw new Error(
        t('No product called "{name}". Add it on the Inventory page first', {
          name: values.product,
        }),
      );
    const qty = Number(values.qty);
    if (!Number.isInteger(qty) || qty < 1)
      throw new Error(t("Quantity should be a whole number, 1 or more"));
    const price = values.price ? toNumber(values.price) : product.price;
    if (!(price >= 0))
      throw new Error(t('Price "{value}" is not a number', { value: values.price }));
    const gstRate = values.gstRate
      ? toNumber(values.gstRate)
      : (product.gstRate ?? 0);
    if (!(gstRate >= 0 && gstRate <= 100))
      throw new Error(
        t('GST rate "{value}" is not a percentage', { value: values.gstRate }),
      );
    const amountPaid = given(values.amountPaid) ? toNumber(values.amountPaid) : undefined;
    if (!(amountPaid === undefined || amountPaid >= 0))
      throw new Error(
        t('Amount paid "{value}" is not a number', { value: values.amountPaid }),
      );
    return {
      date,
      due,
      customer,
      paid: values.paid,
      amountPaid,
      item: {
        productId: product.id,
        name: product.name,
        price,
        gstRate,
        hsn: product.hsn ?? "",
        qty,
      },
    };
  };

  return {
    noun: "invoice",
    matchHint: t("matched by invoice number"),
    note: t("Importing does not change stock levels."),
    write: (invoices) => [
      COLUMNS.map((c) => c.label),
      ...invoices.flatMap((inv) =>
        inv.items.map((item) => [
          inv.id,
          inv.date,
          inv.due,
          inv.customer,
          balanceOf(inv) === 0 ? "Yes" : "No",
          paidOf(inv),
          item.name,
          item.qty,
          item.price,
          item.gstRate ?? 0,
          inv.amount,
        ]),
      ),
    ],
    read: (rows, invoices) => {
      const table = readRows(rows, COLUMNS, REQUIRED);
      if (table.error) return { error: table.error };
      const plan = { records: [], added: 0, updated: 0, left: 0, problems: [] };
      const groups = new Map();
      table.rows.forEach(({ row, values }) => {
        if (!values.id) {
          plan.left++;
          plan.problems.push(
            t("Row {row}: {problem}", { row, problem: t("Invoice number is missing") }),
          );
          return;
        }
        if (!groups.has(values.id))
          groups.set(values.id, { lines: [], failed: false });
        const group = groups.get(values.id);
        try {
          group.lines.push(readLine(values));
        } catch (error) {
          group.failed = true;
          plan.problems.push(t("Row {row}: {problem}", { row, problem: error.message }));
        }
      });

      groups.forEach(({ lines, failed }, id) => {
        if (failed) {
          plan.left++;
          return;
        }
        const saved = invoices.find((i) => i.id === id);
        // The first row decides the customer, dates and payment
        const [{ date, due, customer, paid, amountPaid }] = lines;
        const items = lines.map((line) => line.item);
        const interState = isInterState(customer, profile);
        const amount = gstTotals(items, interState).total;
        plan.records.push({
          id,
          customerId: customer.id,
          customer: customer.name,
          customerGstin: customer.gstin ?? "",
          customerState: customer.state ?? "",
          interState,
          date,
          due: due ?? saved?.due ?? date,
          items,
          amount,
          payments: paymentsFor({ id, date, amount, paid, amountPaid }, saved),
        });
        plan[saved ? "updated" : "added"]++;
      });
      return plan;
    },
  };
};
