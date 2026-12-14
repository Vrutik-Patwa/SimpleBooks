import { createPortal } from "react-dom";
import Modal from "./Modal";
import { statusOf, useData } from "../context/DataContext";
import { gstTotals } from "../utilities/gst";
import { formatCurrency } from "../utilities/formatCurrency";

// When printing, show only the invoice sheet
const printStyles = `
  #invoice-print { display: none; }
  @media print {
    html, body { background: #fff !important; color-scheme: light; }
    body > *:not(#invoice-print) { display: none !important; }
    #invoice-print { display: block; }
  }
`;

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// themed: follow light/dark on screen. The printed copy always stays light.
const Sheet = ({ invoice, themed }) => {
  const dark = (classes) => (themed ? classes : "");
  const { profile } = useData();
  const totals = gstTotals(invoice.items, invoice.interState);
  const hasTax = totals.cgst + totals.sgst + totals.igst > 0;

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
            {hasTax && profile.gstin ? "TAX INVOICE" : "INVOICE"}
          </p>
          <p>{invoice.id}</p>
        </div>
      </div>

      <div className="flex justify-between gap-4 py-4">
        <div>
          <p className={`text-slate-500 ${dark("dark:text-slate-400")}`}>
            Bill to
          </p>
          <p className="font-semibold">{invoice.customer}</p>
          {invoice.customerGstin && <p>GSTIN: {invoice.customerGstin}</p>}
          {invoice.customerState && (
            <p>Place of supply: {invoice.customerState}</p>
          )}
        </div>
        <div className="text-right">
          <p>Issued: {formatDate(invoice.date)}</p>
          <p>Due: {formatDate(invoice.due)}</p>
          <p className="font-semibold">{statusOf(invoice)}</p>
        </div>
      </div>

      <table className="w-full">
        <thead>
          <tr
            className={`border-b border-slate-300 text-slate-500 ${dark("dark:border-slate-600 dark:text-slate-400")}`}
          >
            <th className="py-2 text-left font-medium">Item</th>
            <th className="py-2 text-right font-medium">Qty</th>
            <th className="py-2 text-right font-medium">Price</th>
            <th className="py-2 text-right font-medium">GST</th>
            <th className="py-2 text-right font-medium">Amount</th>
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

      <div className="mt-4 text-right tabular-nums">
        {hasTax && (
          <>
            <p>Taxable amount {formatCurrency(totals.taxable)}</p>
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
          Total {formatCurrency(invoice.amount)}
        </p>
      </div>
    </div>
  );
};

const InvoiceViewModal = ({ invoice, onClose, onMarkPaid }) => {
  const { profile, isAdmin } = useData();
  const message =
    `Hello ${invoice.customer}, invoice ${invoice.id} for ${formatCurrency(invoice.amount)} ` +
    `is due on ${formatDate(invoice.due)}. - ${profile.businessName}`;

  // The PDF file takes its name from the page title
  const downloadPdf = () => {
    const title = document.title;
    document.title = invoice.id;
    window.print();
    document.title = title;
  };

  const button =
    "rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:border-indigo-500 dark:border-slate-700";

  return (
    <Modal title={invoice.id} onClose={onClose}>
      <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
        <Sheet invoice={invoice} themed />
      </div>

      <div className="mt-4 flex flex-wrap justify-end gap-3">
        {statusOf(invoice) !== "Paid" && (
          <>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onMarkPaid(invoice.id)}
                className={button}
              >
                Mark paid
              </button>
            )}
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
              className={button}
            >
              Send WhatsApp reminder
            </a>
          </>
        )}
        <button
          type="button"
          onClick={downloadPdf}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Download PDF
        </button>
      </div>

      {createPortal(
        <div id="invoice-print">
          <style>{printStyles}</style>
          <Sheet invoice={invoice} />
        </div>,
        document.body,
      )}
    </Modal>
  );
};

export default InvoiceViewModal;
