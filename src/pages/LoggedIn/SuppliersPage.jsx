import { useState } from "react";
import AppLayout from "../../Components/AppLayout";
import DataTable, { Badge } from "../../Components/DataTable";
import FormModal from "../../Components/FormModal";
import ConfirmModal from "../../Components/ConfirmModal";
import RowActions from "../../Components/RowActions";
import { useData } from "../../context/DataContext";
import { supplierSchema } from "../../schemas/forms";
import { formatCurrency } from "../../utilities/formatCurrency";

const fields = [
  { name: "name", label: "Supplier name" },
  { name: "contact", label: "Contact person" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "email", label: "Email", type: "email" },
  { name: "payable", label: "Amount you owe (₹)", type: "number", initial: 0 },
];

const SuppliersPage = () => {
  const { suppliers, save, remove } = useData();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const saveSupplier = (values) =>
    save("suppliers", { ...values, payable: Number(values.payable) });

  const columns = [
    {
      label: "Supplier",
      render: (s) => <span className="font-medium">{s.name}</span>,
    },
    { label: "Contact person", render: (s) => s.contact },
    { label: "Phone", render: (s) => s.phone },
    {
      label: "You owe",
      right: true,
      render: (s) =>
        s.payable > 0 ? (
          <Badge tone="warn">{formatCurrency(s.payable)}</Badge>
        ) : (
          <Badge tone="good">Settled</Badge>
        ),
    },
    {
      label: "",
      right: true,
      render: (s) => (
        <RowActions
          label={s.name}
          onEdit={() => setEditing(s)}
          onDelete={() => setDeleting(s)}
        />
      ),
    },
  ];

  return (
    <AppLayout
      title="Suppliers"
      subtitle="Who you buy from and what you owe them"
      action="Add supplier"
      modal={(close) => (
        <FormModal
          title="Add supplier"
          fields={fields}
          schema={supplierSchema}
          onSave={saveSupplier}
          onClose={close}
        />
      )}
      stats={[
        ["Total suppliers", suppliers.length],
        ["Pending payments", suppliers.filter((s) => s.payable > 0).length],
        [
          "Amount payable",
          formatCurrency(suppliers.reduce((sum, s) => sum + s.payable, 0)),
        ],
      ]}
    >
      <DataTable
        columns={columns}
        rows={suppliers}
        searchKeys={["name", "contact", "phone"]}
        placeholder="Search suppliers"
        emptyText="No suppliers yet. Add your first one."
      />

      {editing && (
        <FormModal
          title="Edit supplier"
          fields={fields}
          schema={supplierSchema}
          record={editing}
          onSave={saveSupplier}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmModal
          title="Delete supplier?"
          message={`${deleting.name} will be removed.`}
          onConfirm={() => remove("suppliers", deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </AppLayout>
  );
};

export default SuppliersPage;
