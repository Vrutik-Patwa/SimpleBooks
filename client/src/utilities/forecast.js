import { formatDate } from "./formatDate";

const MONTHS = 6;
const MIN_MONTHS = 3;

const monthKey = (date) => date.toLocaleDateString("en-CA").slice(0, 7); // YYYY-MM
const monthName = (date) => formatDate(date, { month: "short" });
const add = (values) => values.reduce((sum, v) => sum + v, 0);

// Straight line through the monthly values, so a steady rise or fall carries on
const fitLine = (values) => {
  const n = values.length;
  const midX = (n - 1) / 2;
  const mean = add(values) / n;
  const slope =
    add(values.map((y, x) => (x - midX) * (y - mean))) /
    add(values.map((_, x) => (x - midX) ** 2));
  const at = (x) => mean + slope * (x - midX);
  // How far months usually land from the line, used as the likely range
  const spread = Math.sqrt(
    add(values.map((y, x) => (y - at(x)) ** 2)) / Math.max(1, n - 2),
  );
  return { at, slope, mean, spread };
};

// Sales for this month and the next two, and what each product needs over the next 30 days.
// Learns from the last full months only, and returns null until there are three of them.
export const forecast = ({ invoices, products }) => {
  const now = new Date();
  const past = Array.from({ length: MONTHS }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - MONTHS + i, 1);
    const key = monthKey(date);
    return {
      key,
      name: monthName(date),
      invoices: invoices.filter((inv) => inv.date.startsWith(key)),
    };
  });
  // Months before the first invoice are not zero sales
  const first = past.findIndex((m) => m.invoices.length > 0);
  if (first < 0 || MONTHS - first < MIN_MONTHS) return null;
  const months = past.slice(first);

  const amounts = months.map((m) => add(m.invoices.map((i) => i.amount)));
  const line = fitLine(amounts);
  const soFar = add(
    invoices
      .filter((i) => i.date.startsWith(monthKey(now)))
      .map((i) => i.amount),
  );
  const ahead = [0, 1, 2].map((i) => {
    const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const model = line.at(months.length + i);
    // This month can't end below what is already billed
    const floor = i === 0 ? soFar : 0;
    return {
      key: monthKey(date),
      name: monthName(date),
      soFar: i === 0 ? soFar : null,
      expected: Math.max(floor, model),
      low: Math.max(floor, model - line.spread),
      high: Math.max(floor, model + line.spread),
    };
  });

  const needs = products
    .map((p) => {
      const sold = months.map((m) =>
        add(
          m.invoices
            .flatMap((i) => i.items)
            .filter((item) => item.productId === p.id)
            .map((item) => item.qty),
        ),
      );
      const need = Math.ceil(Math.max(0, fitLine(sold).at(months.length)));
      return {
        id: p.id,
        name: p.name,
        stock: p.stock,
        need,
        daysLeft:
          p.stock <= 0 ? 0 : need ? Math.floor((p.stock / need) * 30) : Infinity,
        // Enough for the next 30 days without dropping below the low stock alert
        order: Math.max(0, need + (p.min ?? 0) - p.stock),
      };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft || 0);

  return {
    sales: {
      past: months.map((m, i) => ({
        key: m.key,
        name: m.name,
        amount: amounts[i],
      })),
      ahead,
      slope: line.slope,
      mean: line.mean,
    },
    needs,
  };
};
