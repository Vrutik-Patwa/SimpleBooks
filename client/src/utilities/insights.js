import { statusOf } from "../context/DataContext";
import { t } from "../i18n";
import { formatCurrency } from "./formatCurrency";
import { balanceOf } from "./payments";

const sum = (list) => list.reduce((total, i) => total + balanceOf(i), 0);

// Rule-based for now. Later, replace with a call to your API, which asks the AI model.
export const analyse = async ({ invoices, products }) => {
  const insights = [];
  const unpaid = invoices.filter((i) => balanceOf(i) > 0);
  const late = unpaid.filter((i) => statusOf(i) === "Overdue");

  if (late.length) {
    insights.push({
      tone: "bad",
      title: t("Collect overdue money"),
      text: t("{amount} is overdue, from {names}.", {
        amount: formatCurrency(sum(late)),
        names: [...new Set(late.map((i) => i.customer))].join(", "),
      }),
    });
  }

  if (unpaid.length) {
    const byCustomer = {};
    unpaid.forEach(
      (i) =>
        (byCustomer[i.customer] = (byCustomer[i.customer] ?? 0) + balanceOf(i)),
    );
    const [name, amount] = Object.entries(byCustomer).sort(
      (a, b) => b[1] - a[1],
    )[0];
    insights.push({
      tone: "warn",
      title: t("Biggest amount pending"),
      text: t("{name} holds {percent}% of your unpaid invoices ({amount}).", {
        name,
        percent: Math.round((amount / sum(unpaid)) * 100),
        amount: formatCurrency(amount),
      }),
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
      title: t("Top product"),
      text: t("{name} brought in the most: {amount} before tax.", {
        name: top[0],
        amount: formatCurrency(top[1]),
      }),
    });
  }

  const low = products.filter((p) => p.stock <= p.min);
  if (low.length) {
    const names = low.map((p) => p.name).join(", ");
    insights.push({
      tone: "warn",
      title: t("Restock soon"),
      text:
        low.length === 1
          ? t("{names} is low or out of stock.", { names })
          : t("{names} are low or out of stock.", { names }),
    });
  }

  return insights;
};
