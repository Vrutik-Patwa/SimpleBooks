import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Modal from "./Modal";
import Printable from "./Printable";
import PaymentForm from "./PaymentForm";
import { statusOf, useData } from "../context/DataContext";
import { t } from "../i18n";
import { gstTotals } from "../utilities/gst";
import { formatCurrency } from "../utilities/formatCurrency";
import { formatDate } from "../utilities/formatDate";
import { amountInWords } from "../utilities/amountInWords";
import { balanceOf, paidOf } from "../utilities/payments";
import { printAs } from "../utilities/print";

// UPI apps open this with the payee and amount filled in. Spaces must be %20, not +.
const upiLink = (profile, invoice, amount) =>
  `upi://pay?pa=${profile.upiId}&pn=${encodeURIComponent(profile.businessName)}` +
  `&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Invoice ${invoice.id}`)}`;

// themed: follow light/dark on screen. The printed copy always stays light.
const Sheet = ({ invoice, themed }) => {
  const dark = (classes) => (themed ? classes : "");
  const { profile } = useData();
  const totals = gstTotals(invoice.items, invoice.interState);
  const hasTax = totals.cgst + totals.sgst + totals.igst > 0;
  const paid = paidOf(invoice);
  const due = balanceOf(invoice);

  return (
    <div className={`text-sm text-slate-900 ${dark("dark:text-slate-100")}`}>
      <div className="flex justify-between gap-4 border-b-2 border-indigo-600 pb-4">
        <div>
          <p className="text-lg font-bold">{profile.businessName}</p>
          <p className={`text-slate-600 ${dark("dark:text-slate-400")}`}>
            {profile.address}
          </p>
          <p className={`text-slate-600 ${dark("dark:text-slate-400")}`}>
            {profile.phone}
          </p>
          {profile.gstin && <p>GSTIN: {profile.gstin}</p>}
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold">
            {hasTax && profile.gstin ? t("TAX INVOICE") : t("INVOICE")}
          </p>
          <p>{invoice.id}</p>
        </div>
      </div>

      <div className="flex justify-between gap-4 py-4">
        <div>
          <p className={`text-slate-500 ${dark("dark:text-slate-400")}`}>
            {t("Bill to")}
          </p>
          <p className="font-semibold">{invoice.customer}</p>
          {invoice.customerGstin && <p>GSTIN: {invoice.customerGstin}</p>}
          {invoice.customerState && (
            <p>{t("Place of supply: {state}", { state: invoice.customerState })}</p>
          )}
        </div>
        <div className="text-right">
          <p>{t("Issued: {date}", { date: formatDate(invoice.date) })}</p>
          <p>{t("Due: {date}", { date: formatDate(invoice.due) })}</p>
          <p className="font-semibold">{t(statusOf(invoice))}</p>
        </div>
      </div>

      <table className="w-full">
        <thead>
          <tr
            className={`border-b border-slate-300 text-slate-500 ${dark("dark:border-slate-600 dark:text-slate-400")}`}
          >
            <th className="py-2 text-left font-medium">{t("Item")}</th>
            <th className="py-2 text-right font-medium">{t("Qty")}</th>
            <th className="py-2 text-right font-medium">{t("Price")}</th>
            <th className="py-2 text-right font-medium">GST</th>
            <th className="py-2 text-right font-medium">{t("Amount")}</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, i) => (
            <tr
              key={i}
              className={`border-b border-slate-100 ${dark("dark:border-slate-800")}`}
            >
              <td className="py-2">
                {item.name}
                {item.hsn && (
                  <span className="block text-xs opacity-60">
                    HSN {item.hsn}
                  </span>
                )}
              </td>
              <td className="py-2 text-right tabular-nums">{item.qty}</td>
              <td className="py-2 text-right tabular-nums">
                {formatCurrency(item.price)}
              </td>
              <td className="py-2 text-right tabular-nums">
                {item.gstRate ?? 0}%
              </td>
              <td className="py-2 text-right tabular-nums">
                {formatCurrency(item.qty * item.price)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex flex-col-reverse gap-4 sm:flex-row sm:items-end sm:justify-between">
        {profile.upiId && due > 0 && (
          <div className="flex items-center gap-3">
            <div className="shrink-0 rounded-lg bg-white p-1.5">
              <QRCodeSVG
                value={upiLink(profile, invoice, due)}
                size={88}
                level="M"
                title={t("UPI payment of {amount}", { amount: formatCurrency(due) })}
              />
            </div>
            <div className={`text-xs text-slate-600 ${dark("dark:text-slate-400")}`}>
              <p className={`font-semibold text-slate-900 ${dark("dark:text-slate-100")}`}>
                {t("Scan to pay {amount}", { amount: formatCurrency(due) })}
              </p>
              <p>{t("with any UPI app")}</p>
              <p className="mt-1 break-all">
                {t("UPI ID: {upiId}", { upiId: profile.upiId })}
              </p>
            </div>
          </div>
        )}
        <div className="ml-auto text-right tabular-nums">
          {hasTax && (
            <>
              <p>
                {t("Taxable amount {amount}", {
                  amount: formatCurrency(totals.taxable),
                })}
              </p>
              {invoice.interState ? (
                <p>IGST {formatCurrency(totals.igst)}</p>
              ) : (
                <>
                  <p>CGST {formatCurrency(totals.cgst)}</p>
                  <p>SGST {formatCurrency(totals.sgst)}</p>
                </>
              )}
            </>
          )}
          <p className="text-xl font-bold">
            {t("Total {amount}", { amount: formatCurrency(invoice.amount) })}
          </p>
          {paid > 0 && (
            <>
              <p>{t("Paid {amount}", { amount: formatCurrency(paid) })}</p>
              <p className="font-semibold">
                {t("Balance due {amount}", { amount: formatCurrency(due) })}
              </p>
            </>
          )}
        </div>
      </div>
      <p
        className={`mt-3 border-t border-slate-200 pt-3 text-xs ${dark("dark:border-slate-700")}`}
      >
        <span className={`text-slate-500 ${dark("dark:text-slate-400")}`}>
          {t("Amount in words:")}{" "}
        </span>
        {amountInWords(invoice.amount)}
      </p>
    </div>
  );
};

const Payments = ({ invoice }) => {
  const { isAdmin, removePayment } = useData();
  const [removing, setRemoving] = useState(null);

  return (
    <section className="mt-4">
      <h3 className="text-sm font-semibold">{t("Payments received")}</h3>
      <ul className="mt-2 divide-y divide-slate-100 text-sm dark:divide-slate-800">
        {invoice.payments.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
            <div className="min-w-0">
              <p>
                {formatDate(p.date)} · {t(p.mode)}
              </p>
              {p.reference && (
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {t("Ref {reference}", { reference: p.reference })}
                </p>
              )}
            </div>
            <div className="ml-auto flex items-center gap-3">
              <span className="tabular-nums">{formatCurrency(p.amount)}</span>
              {isAdmin &&
                (removing === p.id ? (
                  <span className="flex items-center gap-2 text-xs font-medium">
                    {t("Remove it?")}
                    <button
                      type="button"
                      onClick={() => removePayment(invoice.id, p.id)}
                      className="text-rose-600 dark:text-rose-400"
                    >
                      {t("Yes")}
                    </button>
                    <button type="button" onClick={() => setRemoving(null)}>
                      {t("No")}
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRemoving(p.id)}
                    aria-label={t("Remove payment of {amount} on {date}", {
                      amount: formatCurrency(p.amount),
                      date: formatDate(p.date),
                    })}
                    className="text-xs font-medium text-rose-600 dark:text-rose-400"
                  >
                    {t("Remove")}
                  </button>
                ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

const InvoiceViewModal = ({ invoice, onClose }) => {
  const { profile, isAdmin } = useData();
  const [paying, setPaying] = useState(false);
  const due = balanceOf(invoice);
  const details = {
    customer: invoice.customer,
    amount: formatCurrency(due),
    id: invoice.id,
    date: formatDate(invoice.due),
  };
  const message = [
    statusOf(invoice) === "Overdue"
      ? t("Hello {customer}, {amount} on invoice {id} was due on {date}.", details)
      : t("Hello {customer}, {amount} on invoice {id} is due on {date}.", details),
    profile.upiId && t("You can pay by UPI to {upiId}.", { upiId: profile.upiId }),
    `- ${profile.businessName}`,
  ]
    .filter(Boolean)
    .join(" ");

  const button =
    "rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:border-indigo-500 dark:border-slate-700";

  return (
    <Modal title={invoice.id} onClose={onClose}>
      {/* Leaves room below for the buttons, or for the payment form while it's open */}
      <div
        className={`${
          paying
            ? "max-h-[25vh] sm:max-h-[calc(100vh-30rem)]"
            : "max-h-[50vh] sm:max-h-[calc(100vh-18rem)]"
        } overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950`}
      >
        <Sheet invoice={invoice} themed />
      </div>

      {invoice.payments.length > 0 && !paying && <Payments invoice={invoice} />}

      {paying ? (
        <div className="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <h3 className="mb-2 font-semibold">{t("Record a payment")}</h3>
          <PaymentForm invoice={invoice} onDone={() => setPaying(false)} />
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap justify-end gap-3">
          {due > 0 && (
            <>
              {isAdmin && (
                <button type="button" onClick={() => setPaying(true)} className={button}>
                  {t("Record payment")}
                </button>
              )}
              <a
                href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noreferrer"
                className={button}
              >
                {t("Send WhatsApp reminder")}
              </a>
            </>
          )}
          <button
            type="button"
            onClick={() => printAs(invoice.id)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {t("Download PDF")}
          </button>
        </div>
      )}

      <Printable>
        <Sheet invoice={invoice} />
      </Printable>
    </Modal>
  );
};

export default InvoiceViewModal;
