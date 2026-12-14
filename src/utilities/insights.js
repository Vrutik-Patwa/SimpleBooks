import { statusOf } from "../context/DataContext";
import { formatCurrency } from "./formatCurrency";

const sum = (list) => list.reduce((total, x) => total + x.amount, 0);

// Rule-based for now. Later, replace with a call to your API, which asks the AI model.
export const analyse = async ({ invoices, products }) => {
  const insights = [];
  const unpaid = invoices.filter((i) => !i.paid);
  const late = unpaid.filter((i) => statusOf(i) === "Overdue");

  if (late.length) {
    insights.push({
      tone: "bad",
      title: "Collect overdue money",
      text: `${formatCurrency(sum(late))} is overdue, from ${[...new Set(late.map((i) => i.customer))].join(", ")}.`,
    });
  }

  if (unpaid.length) {
    const byCustomer = {};
    unpaid.forEach(
      (i) =>
        (byCustomer[i.customer] = (byCustomer[i.customer] ?? 0) + i.amount),
    );
    const [name, amount] = Object.entries(byCustomer).sort(
      (a, b) => b[1] - a[1],
    )[0];
    insights.push({
      tone: "warn",
      title: "Biggest amount pending",
      text: `${name} holds ${Math.round((amount / sum(unpaid)) * 100)}% of your unpaid invoices (${formatCurrency(amount)}).`,
    });
  }

  const sold = {};
  invoices.forEach((i) =>
    i.items.forEach(
      (item) =>
        (sold[item.name] = (sold[item.name] ?? 0) + item.price * item.qty),
    ),
  );
  const top = Object.entries(sold).sort((a, b) => b[1] - a[1])[0];
  if (top) {
    insights.push({
      tone: "good",
      title: "Top product",
      text: `${top[0]} brought in the most: ${formatCurrency(top[1])} before tax.`,
    });
  }

  const low = products.filter((p) => p.stock <= p.min);
  if (low.length) {
    insights.push({
      tone: "warn",
      title: "Restock soon",
      text: `${low.map((p) => p.name).join(", ")} ${low.length === 1 ? "is" : "are"} low or out of stock.`,
    });
  }

  return insights;
};
