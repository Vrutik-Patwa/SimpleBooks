import { useState } from "react";
import AddInvoiceModal from "./AddInvoiceModal";
import AppLayout, { muted } from "./AppLayout";
import DataTable, { Badge } from "./DataTable";
import { formatCurrency } from "../../utilities/formatCurrency";

// Sample data: replace with your API
const sampleInvoices = [
  {
    id: "INV-1043",
    customer: "Mehta Stores",
    date: "2026-12-10",
    due: "2026-12-24",
    amount: 8500,
    status: "Pending",
  },
  {
    id: "INV-1042",
    customer: "Sharma Traders",
    date: "2026-12-08",
    due: "2026-12-22",
    amount: 12000,
    status: "Paid",
  },
  {
    id: "INV-1041",
    customer: "Rao Electricals",
    date: "2026-11-20",
    due: "2026-12-04",
    amount: 3200,
    status: "Overdue",
  },
  {
    id: "INV-1040",
    customer: "Gupta & Sons",
    date: "2026-11-15",
    due: "2026-11-29",
    amount: 6400,
    status: "Paid",
  },
];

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
    render: (i) => <Badge tone={tone[i.status]}>{i.status}</Badge>,
  },
];

const InvoicesPage = () => {
  const [filter, setFilter] = useState("All");
  const [sortBy, setSortBy] = useState("date");
  const [invoices, setInvoices] = useState(sampleInvoices);

  const addInvoice = ({ customer, due, amount }) =>
    setInvoices((list) => [
      {
        id: `INV-${1040 + list.length}`,
        customer,
        due,
        amount,
        date: new Date().toLocaleDateString("en-CA"),
        status: "Pending",
      },
      ...list,
    ]);

  const rows = invoices
    .filter((i) => filter === "All" || i.status === filter)
    .sort((a, b) =>
      sortBy === "amount" ? b.amount - a.amount : b.date.localeCompare(a.date),
    );

  return (
    <AppLayout
      title="Invoices"
      subtitle="Create invoices and follow up on payments"
      action="New invoice"
      modal={(close) => <AddInvoiceModal onClose={close} onSave={addInvoice} />}
      stats={[
        ["Total billed", total(invoices)],
        [
          "Awaiting payment",
          total(invoices.filter((i) => i.status === "Pending")),
        ],
        ["Overdue", total(invoices.filter((i) => i.status === "Overdue"))],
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
        columns={columns}
        rows={rows}
        searchKeys={["id", "customer"]}
        placeholder="Search invoices"
      />
    </AppLayout>
  );
};

export default InvoicesPage;
