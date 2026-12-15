import { useState } from "react";
import InvoiceFormModal from "../../Components/InvoiceFormModal";
import ConfirmModal from "../../Components/ConfirmModal";
import RowActions from "../../Components/RowActions";
import CsvTools from "../../Components/CsvTools";
import { statusOf, useData } from "../../context/DataContext";
import InvoiceViewModal from "../../Components/InvoiceViewModal";
import AppLayout, { muted } from "../../Components/AppLayout";
import DataTable, { Badge } from "../../Components/DataTable";
import { t } from "../../i18n";
import { formatCurrency } from "../../utilities/formatCurrency";
import { formatDate } from "../../utilities/formatDate";
import { invoiceCsv } from "../../utilities/invoiceCsv";
import { balanceOf, paidOf } from "../../utilities/payments";

const tone = { Paid: "good", "Part paid": "info", Pending: "warn", Overdue: "bad" };
const filters = ["All", "Paid", "Part paid", "Pending", "Overdue"];

const total = (list, amountOf = (i) => i.amount) =>
  formatCurrency(list.reduce((sum, i) => sum + amountOf(i), 0));

const InvoicesPage = () => {
  const [filter, setFilter] = useState("All");
  const [sortBy, setSortBy] = useState("date");
  const { invoices, customers, products, profile, removeInvoice } = useData();
  const [openId, setOpenId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const openInvoice = invoices.find((i) => i.id === openId);

  const columns = [
    {
      label: t("Invoice"),
      render: (i) => <span className="font-medium">{i.id}</span>,
    },
    { label: t("Customer"), render: (i) => i.customer },
    { label: t("Issued"), render: (i) => formatDate(i.date) },
    { label: t("Due"), render: (i) => formatDate(i.due) },
    {
      label: t("Amount"),
      right: true,
      render: (i) => (
        <>
          {formatCurrency(i.amount)}
          {paidOf(i) > 0 && balanceOf(i) > 0 && (
            <span className={`block text-xs ${muted}`}>
              {t("{amount} due", { amount: formatCurrency(balanceOf(i)) })}
            </span>
          )}
        </>
      ),
    },
    {
      label: t("Status"),
      right: true,
      render: (i) => <Badge tone={tone[statusOf(i)]}>{t(statusOf(i))}</Badge>,
    },
    {
      label: "",
      right: true,
      render: (i) => (
        <RowActions
          label={i.id}
          onView={() => setOpenId(i.id)}
          onEdit={() => setEditing(i)}
          onDelete={() => setDeleting(i)}
        />
      ),
    },
  ];

  const rows = invoices
    .filter((i) => filter === "All" || statusOf(i) === filter)
    .sort((a, b) =>
      sortBy === "amount" ? b.amount - a.amount : b.date.localeCompare(a.date),
    );

  return (
    <AppLayout
      title={t("Invoices")}
      subtitle={t("Create invoices and follow up on payments")}
      action={t("New invoice")}
      modal={(close) => <InvoiceFormModal onClose={close} />}
      stats={[
        [t("Total billed"), total(invoices)],
        [
          t("Awaiting payment"),
          total(
            invoices.filter((i) => ["Pending", "Part paid"].includes(statusOf(i))),
            balanceOf,
          ),
        ],
        [
          t("Overdue"),
          total(invoices.filter((i) => statusOf(i) === "Overdue"), balanceOf),
        ],
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full overflow-x-auto rounded-lg bg-slate-200/60 p-1 text-sm dark:bg-slate-800">
          {filters.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
              className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 font-medium sm:px-3 ${
                filter === name ? "bg-white shadow-sm dark:bg-slate-700" : muted
              }`}
            >
              {t(name)}
            </button>
          ))}
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label={t("Sort invoices")}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="date">{t("Newest first")}</option>
          <option value="amount">{t("Highest amount")}</option>
        </select>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        searchKeys={["id", "customer"]}
        placeholder={t("Search invoices")}
        emptyText={t("No invoices to show")}
        tools={
          <CsvTools
            type="invoices"
            format={invoiceCsv({ customers, products, profile })}
          />
        }
      />
      {openInvoice && (
        <InvoiceViewModal invoice={openInvoice} onClose={() => setOpenId(null)} />
      )}
      {editing && (
        <InvoiceFormModal invoice={editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <ConfirmModal
          title={t("Delete invoice?")}
          message={t(
            "{id} for {customer} will be removed and its items go back into stock.",
            { id: deleting.id, customer: deleting.customer },
          )}
          onConfirm={() => removeInvoice(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </AppLayout>
  );
};

export default InvoicesPage;
