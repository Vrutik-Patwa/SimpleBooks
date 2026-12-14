import { useState } from "react";
import AppLayout from "../../Components/AppLayout";
import DataTable, { Badge } from "../../Components/DataTable";
import FormModal from "../../Components/FormModal";
import ConfirmModal from "../../Components/ConfirmModal";
import RowActions from "../../Components/RowActions";
import { useData } from "../../context/DataContext";
import { customerSchema } from "../../schemas/forms";
import { STATES } from "../../utilities/gst";
import { formatCurrency } from "../../utilities/formatCurrency";

const fields = [
  { name: "name", label: "Customer name" },
  { name: "company", label: "Company name" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "email", label: "Email", type: "email" },
  { name: "state", label: "State", options: STATES },
  { name: "gstin", label: "GSTIN (optional)" },
  { name: "balance", label: "Opening balance (₹)", type: "number", initial: 0 },
];

const CustomersPage = () => {
  const { customers, invoices, save, remove } = useData();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const saveCustomer = (values) =>
    save("customers", {
      ...values,
      gstin: values.gstin.trim().toUpperCase(),
      balance: Number(values.balance),
    });

  // Balance = opening balance + unpaid invoices
  const rows = customers.map((c) => {
    const own = invoices.filter((i) => i.customerId === c.id);
    const unpaid = own
      .filter((i) => !i.paid)
      .reduce((sum, i) => sum + i.amount, 0);
    return { ...c, count: own.length, due: c.balance + unpaid };
  });

  const columns = [
    {
      label: "Customer",
      render: (c) => <span className="font-medium">{c.name}</span>,
    },
    { label: "Company", render: (c) => c.company },
    { label: "Phone", render: (c) => c.phone },
    { label: "Invoices", right: true, render: (c) => c.count },
    {
      label: "Balance",
      right: true,
      render: (c) =>
        c.due > 0 ? (
          <Badge tone="warn">{formatCurrency(c.due)}</Badge>
        ) : (
          <Badge tone="good">Clear</Badge>
        ),
    },
    {
      label: "",
      right: true,
      render: (c) => (
        <RowActions
          label={c.name}
          onEdit={() => setEditing(c)}
          onDelete={() => setDeleting(c)}
        />
      ),
    },
  ];

  return (
    <AppLayout
      title="Customers"
      subtitle="Who buys from you and who still has to pay"
      action="Add customer"
      modal={(close) => (
        <FormModal
          title="Add customer"
          fields={fields}
          schema={customerSchema}
          onSave={saveCustomer}
          onClose={close}
        />
      )}
      stats={[
        ["Total customers", rows.length],
        ["With dues", rows.filter((c) => c.due > 0).length],
        [
          "Outstanding",
          formatCurrency(rows.reduce((sum, c) => sum + c.due, 0)),
        ],
      ]}
    >
      <DataTable
        columns={columns}
        rows={rows}
        searchKeys={["name", "company", "phone"]}
        placeholder="Search customers"
        emptyText="No customers yet. Add your first one."
      />

      {editing && (
        <FormModal
          title="Edit customer"
          fields={fields}
          schema={customerSchema}
          record={editing}
          onSave={saveCustomer}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmModal
          title="Delete customer?"
          message={`${deleting.name} will be removed. Their invoices are kept${deleting.due > 0 ? `, and they still owe ${formatCurrency(deleting.due)}` : ""}.`}
          onConfirm={() => remove("customers", deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </AppLayout>
  );
};

export default CustomersPage;
