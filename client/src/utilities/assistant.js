import { statusOf } from "../context/DataContext";
import { t } from "../i18n";
import { formatCurrency } from "./formatCurrency";
import { balanceOf, customerDue } from "./payments";

// Each one contains a keyword askAssistant looks for, in both languages
export const suggestions = () => [
  t("Who owes me the most?"),
  t("What is overdue?"),
  t("What is low in stock?"),
  t("What do I owe suppliers?"),
];

const sum = (list, key) =>
  list.reduce((total, x) => total + Number(x[key] ?? 0), 0);

// Biggest first
const dues = ({ customers, invoices }) =>
  customers
    .map((c) => ({ ...c, due: customerDue(c, invoices) }))
    .sort((a, b) => b.due - a.due);

// Under an answer or insights from these rules, after the server couldn't get Gemini's. Nothing
// when AI answers simply aren't set up, since then the rules are the assistant.
export const fallbackNote = (problem) =>
  problem.status === 503
    ? null
    : problem.status === 429
      ? t("Today's AI answers are used up, so this comes from SimpleBooks' own rules.")
      : t("The AI assistant isn't answering right now, so this comes from SimpleBooks' own rules.");

// Keyword matching, for when Gemini can't answer
export const askAssistant = async (question, data) => {
  const q = question.toLowerCase();
  const { products, suppliers, invoices } = data;
  const has = (...words) => words.some((w) => q.includes(w));

  const customer = dues(data).find((c) => q.includes(c.name.toLowerCase()));
  if (customer)
    return t("{name} owes {amount}. Phone: {phone}.", {
      name: customer.name,
      amount: formatCurrency(customer.due),
      phone: customer.phone,
    });

  const product = products.find((p) => q.includes(p.name.toLowerCase()));
  if (product)
    return t("{name}: {count} in stock at {price} each.", {
      name: product.name,
      count: product.stock,
      price: formatCurrency(product.price),
    });

  if (has("supplier", "i owe", "payable", "सप्लायर")) {
    const unpaid = suppliers.filter((s) => s.payable > 0);
    if (!unpaid.length) return t("You don't owe any supplier.");
    return (
      `${t("You owe {amount}:", { amount: formatCurrency(sum(unpaid, "payable")) })}\n` +
      unpaid.map((s) => `• ${s.name}: ${formatCurrency(s.payable)}`).join("\n")
    );
  }

  if (has("overdue", "late", "ओवरड्यू", "देरी")) {
    const late = invoices.filter((i) => statusOf(i) === "Overdue");
    if (!late.length) return t("No invoices are overdue.");
    return late
      .map((i) => `• ${i.id}, ${i.customer}: ${formatCurrency(balanceOf(i))}`)
      .join("\n");
  }

  if (has("owes", "due", "pending", "collect", "बकाया", "वसूल")) {
    const owing = dues(data).filter((c) => c.due > 0);
    if (!owing.length) return t("Nobody owes you money.");
    return (
      `${t("Total to collect: {amount}", { amount: formatCurrency(sum(owing, "due")) })}\n` +
      owing
        .slice(0, 5)
        .map((c) => `• ${c.name}: ${formatCurrency(c.due)}`)
        .join("\n")
    );
  }

  if (has("stock", "reorder", "inventory", "स्टॉक")) {
    const low = products.filter((p) => p.stock <= p.min);
    if (!low.length) return t("Nothing is low in stock.");
    return low
      .map((p) => `• ${t("{name}: {count} left", { name: p.name, count: p.stock })}`)
      .join("\n");
  }

  if (has("sales", "billed", "revenue", "बिक्री", "बिल")) {
    return t("You have billed {amount} across {count} invoices.", {
      amount: formatCurrency(sum(invoices, "amount")),
      count: invoices.length,
    });
  }

  return t(
    "I can answer questions about dues, overdue invoices, stock, suppliers and total billing. You can also ask about a customer or product by its full name.",
  );
};
