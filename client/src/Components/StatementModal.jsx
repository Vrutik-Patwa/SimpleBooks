import Modal from "./Modal";
import Printable from "./Printable";
import { today, useData } from "../context/DataContext";
import { t } from "../i18n";
import { formatCurrency } from "../utilities/formatCurrency";
import { formatDate } from "../utilities/formatDate";
import { statement } from "../utilities/payments";
import { printAs } from "../utilities/print";

// themed: follow light/dark on screen. The printed copy always stays light.
const Sheet = ({ customer, result, themed }) => {
  const dark = (classes) => (themed ? classes : "");
  const { profile } = useData();
  const soft = `text-slate-500 ${dark("dark:text-slate-400")}`;
  const line = `border-b border-slate-100 ${dark("dark:border-slate-800")}`;
  const money = (n) => (n === undefined ? "" : formatCurrency(n));

  return (
    <div className={`text-sm text-slate-900 ${dark("dark:text-slate-100")}`}>
      <div className="flex justify-between gap-4 border-b-2 border-indigo-600 pb-4">
        <div>
          <p className="text-lg font-bold">{profile.businessName}</p>
          <p className={soft}>{profile.address}</p>
          <p className={soft}>{profile.phone}</p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold">{t("STATEMENT")}</p>
          <p>{t("As of {date}", { date: formatDate(today()) })}</p>
        </div>
      </div>

      <div className="py-4">
        <p className={soft}>{t("Customer")}</p>
        <p className="font-semibold">{customer.name}</p>
        {customer.company && customer.company !== customer.name && <p>{customer.company}</p>}
        {customer.phone && <p>{customer.phone}</p>}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem]">
          <thead>
            <tr className={`border-b border-slate-300 ${soft} ${dark("dark:border-slate-600")}`}>
              <th className="py-2 text-left font-medium">{t("Date")}</th>
              <th className="py-2 text-left font-medium">{t("Details")}</th>
              <th className="py-2 text-right font-medium">{t("Billed")}</th>
              <th className="py-2 text-right font-medium">{t("Received")}</th>
              <th className="py-2 text-right font-medium">{t("Balance")}</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {result.opening !== 0 && (
              <tr className={line}>
                <td className="py-2" />
                <td className="py-2">{t("Opening balance")}</td>
                <td />
                <td />
                <td className="py-2 text-right">{formatCurrency(result.opening)}</td>
              </tr>
            )}
            {result.rows.map((row, n) => (
              <tr key={n} className={line}>
                <td className="whitespace-nowrap py-2 pr-3">{formatDate(row.date)}</td>
                <td className="py-2">
                  {row.debit === undefined
                    ? t("Payment for {invoice} · {mode}", {
                        invoice: row.invoice,
                        mode: t(row.mode),
                      })
                    : t("Invoice {id}", { id: row.invoice })}
                  {row.reference && (
                    <span className="block text-xs opacity-60">
                      {t("Ref {reference}", { reference: row.reference })}
                    </span>
                  )}
                </td>
                <td className="py-2 text-right">{money(row.debit)}</td>
                <td className="py-2 text-right">{money(row.credit)}</td>
                <td className="py-2 text-right">{formatCurrency(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {result.rows.length === 0 && <p className={`py-4 ${soft}`}>{t("No invoices yet.")}</p>}

      <div className="mt-4 text-right tabular-nums">
        {result.opening !== 0 && (
          <p>{t("Opening balance {amount}", { amount: formatCurrency(result.opening) })}</p>
        )}
        <p>{t("Billed {amount}", { amount: formatCurrency(result.billed) })}</p>
        <p>{t("Received {amount}", { amount: formatCurrency(result.received) })}</p>
        <p className="text-xl font-bold">
          {result.balance < 0
            ? t("In credit {amount}", { amount: formatCurrency(-result.balance) })
            : t("Balance due {amount}", { amount: formatCurrency(result.balance) })}
        </p>
      </div>
    </div>
  );
};

const StatementModal = ({ customer, onClose }) => {
  const { invoices, profile } = useData();
  const result = statement(customer, invoices);
  const title = t("Statement for {name}", { name: customer.name });
  const message = [
    t("Hello {name}, your balance with {business} is {amount} as of {date}.", {
      name: customer.name,
      business: profile.businessName,
      amount: formatCurrency(result.balance),
      date: formatDate(today()),
    }),
    profile.upiId && t("You can pay by UPI to {upiId}.", { upiId: profile.upiId }),
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Modal title={title} onClose={onClose}>
      <div className="max-h-[calc(100vh-13rem)] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
        <Sheet customer={customer} result={result} themed />
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-3">
        {result.balance > 0 && (
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:border-indigo-500 dark:border-slate-700"
          >
            {t("Send on WhatsApp")}
          </a>
        )}
        <button
          type="button"
          onClick={() => printAs(title)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          {t("Download PDF")}
        </button>
      </div>
      <Printable>
        <Sheet customer={customer} result={result} />
      </Printable>
    </Modal>
  );
};

export default StatementModal;
