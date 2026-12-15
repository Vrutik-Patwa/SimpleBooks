const round = (n) => Math.round(n * 100) / 100;

export const PAYMENT_MODES = ["UPI", "Cash", "Bank transfer", "Cheque", "Card", "Other"];

export const paidOf = (invoice) =>
  round((invoice.payments ?? []).reduce((sum, p) => sum + p.amount, 0));

// Never below zero, even when an edit makes the invoice smaller than what was paid
export const balanceOf = (invoice) =>
  Math.max(0, round(invoice.amount - paidOf(invoice)));

// Saved data from before payments were recorded only says whether an invoice was paid
export const withPayments = (invoice) => {
  if (invoice.payments) return invoice;
  const { paid, ...rest } = invoice;
  return {
    ...rest,
    payments: paid
      ? [{ id: `${rest.id}-1`, date: rest.date, amount: rest.amount, mode: "Other" }]
      : [],
  };
};

// Opening balance plus what is still due on each invoice
export const customerDue = (customer, invoices) =>
  round(
    Number(customer.balance ?? 0) +
      invoices
        .filter((i) => i.customerId === customer.id)
        .reduce((sum, i) => sum + balanceOf(i), 0),
  );

// Every invoice and payment for one customer, oldest first, with the balance after each
export const statement = (customer, invoices) => {
  const own = invoices.filter((i) => i.customerId === customer.id);
  const entries = [
    ...own.map((i) => ({ date: i.date, invoice: i.id, debit: i.amount })),
    ...own.flatMap((i) =>
      (i.payments ?? []).map((p) => ({
        date: p.date,
        invoice: i.id,
        mode: p.mode,
        reference: p.reference,
        credit: p.amount,
      })),
    ),
  ]
    // On the same day the invoice comes before its payment
    .sort((a, b) => a.date.localeCompare(b.date) || Boolean(b.debit) - Boolean(a.debit));

  const opening = Number(customer.balance ?? 0);
  let balance = opening;
  const rows = entries.map((entry) => {
    balance = round(balance + (entry.debit ?? 0) - (entry.credit ?? 0));
    return { ...entry, balance };
  });
  return {
    opening,
    rows,
    billed: round(own.reduce((sum, i) => sum + i.amount, 0)),
    received: round(own.reduce((sum, i) => sum + paidOf(i), 0)),
    balance,
  };
};
