import { statusOf } from "../context/DataContext";
import { formatCurrency } from "./formatCurrency";

export const SUGGESTIONS = [
  "Who owes me the most?",
  "What is overdue?",
  "What is low in stock?",
  "What do I owe suppliers?",
];

const sum = (list, key) =>
  list.reduce((total, x) => total + Number(x[key] ?? 0), 0);

// Opening balance + unpaid invoices, biggest first
const dues = ({ customers, invoices }) =>
  customers
    .map((c) => ({
      ...c,
      due:
        Number(c.balance ?? 0) +
        sum(
          invoices.filter((i) => i.customerId === c.id && !i.paid),
          "amount",
        ),
    }))
    .sort((a, b) => b.due - a.due);

// Read-only keyword matching. Later, replace with a call to your API, which talks to the AI model.
export const askAssistant = async (question, data) => {
  const q = question.toLowerCase();
  const { products, suppliers, invoices } = data;
  const has = (...words) => words.some((w) => q.includes(w));

  const customer = dues(data).find((c) => q.includes(c.name.toLowerCase()));
  if (customer)
    return `${customer.name} owes ${formatCurrency(customer.due)}. Phone: ${customer.phone}.`;

  const product = products.find((p) => q.includes(p.name.toLowerCase()));
  if (product)
    return `${product.name}: ${product.stock} in stock at ${formatCurrency(product.price)} each.`;

  if (has("supplier", "i owe", "payable")) {
    const unpaid = suppliers.filter((s) => s.payable > 0);
    if (!unpaid.length) return "You don't owe any supplier.";
    return (
      `You owe ${formatCurrency(sum(unpaid, "payable"))}:\n` +
      unpaid.map((s) => `• ${s.name}: ${formatCurrency(s.payable)}`).join("\n")
    );
  }

  if (has("overdue", "late")) {
    const late = invoices.filter((i) => statusOf(i) === "Overdue");
    if (!late.length) return "No invoices are overdue.";
    return late
      .map((i) => `• ${i.id}, ${i.customer}: ${formatCurrency(i.amount)}`)
      .join("\n");
  }

  if (has("owes", "due", "pending", "collect")) {
    const owing = dues(data).filter((c) => c.due > 0);
    if (!owing.length) return "Nobody owes you money.";
    return (
      `Total to collect: ${formatCurrency(sum(owing, "due"))}\n` +
      owing
        .slice(0, 5)
        .map((c) => `• ${c.name}: ${formatCurrency(c.due)}`)
        .join("\n")
    );
  }

  if (has("stock", "reorder", "inventory")) {
    const low = products.filter((p) => p.stock <= p.min);
    if (!low.length) return "Nothing is low in stock.";
    return low.map((p) => `• ${p.name}: ${p.stock} left`).join("\n");
  }

  if (has("sales", "billed", "revenue")) {
    return `You have billed ${formatCurrency(sum(invoices, "amount"))} across ${invoices.length} invoices.`;
  }

  return "I can answer questions about dues, overdue invoices, stock, suppliers and total billing. You can also ask about a customer or product by its full name.";
};
