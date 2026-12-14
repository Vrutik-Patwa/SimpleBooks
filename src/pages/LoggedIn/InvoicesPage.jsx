import { useState } from "react";
import InvoiceFormModal from "../../Components/InvoiceFormModal";
import ConfirmModal from "../../Components/ConfirmModal";
import RowActions from "../../Components/RowActions";
import { statusOf, useData } from "../../context/DataContext";
import InvoiceViewModal from "../../Components/InvoiceViewModal";
import AppLayout, { muted } from "../../Components/AppLayout";
import DataTable, { Badge } from "../../Components/DataTable";
import { formatCurrency } from "../../utilities/formatCurrency";

const tone = { Paid: "good", Pending: "warn", Overdue: "bad" };
const filters = ["All", "Paid", "Pending", "Overdue"];

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const total = (list) =>
  formatCurrency(list.reduce((sum, i) => sum + i.amount, 0));

const columns = [
  {
    label: "Invoice",
    render: (i) => <span className="font-medium">{i.id}</span>,
  },
  { label: "Customer", render: (i) => i.customer },
  { label: "Issued", render: (i) => formatDate(i.date) },
  { label: "Due", render: (i) => formatDate(i.due) },
  { label: "Amount", right: true, render: (i) => formatCurrency(i.amount) },
  {
    label: "Status",
    right: true,
    render: (i) => <Badge tone={tone[statusOf(i)]}>{statusOf(i)}</Badge>,
  },
];

const InvoicesPage = () => {
  const [filter, setFilter] = useState("All");
  const [sortBy, setSortBy] = useState("date");
  const { invoices, removeInvoice, setPaid } = useData();
  const [openId, setOpenId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const openInvoice = invoices.find((i) => i.id === openId);

  const viewColumn = {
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
  };

  const rows = invoices
    .filter((i) => filter === "All" || statusOf(i) === filter)
    .sort((a, b) =>
      sortBy === "amount" ? b.amount - a.amount : b.date.localeCompare(a.date),
    );

  return (
    <AppLayout
      title="Invoices"
      subtitle="Create invoices and follow up on payments"
      action="New invoice"
      modal={(close) => <InvoiceFormModal onClose={close} />}
      stats={[
        ["Total billed", total(invoices)],
        [
          "Awaiting payment",
          total(invoices.filter((i) => statusOf(i) === "Pending")),
        ],
        ["Overdue", total(invoices.filter((i) => statusOf(i) === "Overdue"))],
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-lg bg-slate-200/60 p-1 text-sm dark:bg-slate-800">
          {filters.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
              className={`rounded-md px-3 py-1.5 font-medium ${
                filter === name ? "bg-white shadow-sm dark:bg-slate-700" : muted
              }`}
            >
              {name}
            </button>
          ))}
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sort invoices"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="date">Newest first</option>
          <option value="amount">Highest amount</option>
        </select>
      </div>
      <DataTable
        columns={[...columns, viewColumn]}
        rows={rows}
        searchKeys={["id", "customer"]}
        placeholder="Search invoices"
        emptyText="No invoices to show"
      />
      {openInvoice && (
        <InvoiceViewModal
          invoice={openInvoice}
          onClose={() => setOpenId(null)}
          onMarkPaid={(id) => setPaid(id, true)}
        />
      )}
      {editing && (
        <InvoiceFormModal invoice={editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <ConfirmModal
          title="Delete invoice?"
          message={`${deleting.id} for ${deleting.customer} will be removed and its items go back into stock.`}
          onConfirm={() => removeInvoice(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </AppLayout>
  );
};

export default InvoicesPage;
