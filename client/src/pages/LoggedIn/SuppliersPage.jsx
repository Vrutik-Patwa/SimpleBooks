import { useState } from "react";
import AppLayout from "../../Components/AppLayout";
import DataTable, { Badge } from "../../Components/DataTable";
import FormModal from "../../Components/FormModal";
import ConfirmModal from "../../Components/ConfirmModal";
import RowActions from "../../Components/RowActions";
import CsvTools from "../../Components/CsvTools";
import { useData } from "../../context/DataContext";
import { t } from "../../i18n";
import { supplierSchema } from "../../schemas/forms";
import { formatCurrency } from "../../utilities/formatCurrency";
import { listCsv } from "../../utilities/csv";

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
  const csv = listCsv({
    noun: "supplier",
    fields,
    schema: supplierSchema,
    matchBy: "name",
  });

  const saveSupplier = (values) =>
    save("suppliers", { ...values, payable: Number(values.payable) });

  const columns = [
    {
      label: t("Supplier"),
      render: (s) => <span className="font-medium">{s.name}</span>,
    },
    { label: t("Contact person"), render: (s) => s.contact },
    { label: t("Phone"), render: (s) => s.phone },
    {
      label: t("You owe"),
      right: true,
      render: (s) =>
        s.payable > 0 ? (
          <Badge tone="warn">{formatCurrency(s.payable)}</Badge>
        ) : (
          <Badge tone="good">{t("Settled")}</Badge>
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
      title={t("Suppliers")}
      subtitle={t("Who you buy from and what you owe them")}
      action={t("Add supplier")}
      modal={(close) => (
        <FormModal
          title={t("Add supplier")}
          fields={fields}
          schema={supplierSchema}
          onSave={saveSupplier}
          onClose={close}
        />
      )}
      stats={[
        [t("Total suppliers"), suppliers.length],
        [t("Pending payments"), suppliers.filter((s) => s.payable > 0).length],
        [
          t("Amount payable"),
          formatCurrency(suppliers.reduce((sum, s) => sum + s.payable, 0)),
        ],
      ]}
    >
      <DataTable
        columns={columns}
        rows={suppliers}
        searchKeys={["name", "contact", "phone"]}
        placeholder={t("Search suppliers")}
        emptyText={t("No suppliers yet. Add your first one.")}
        tools={<CsvTools type="suppliers" format={csv} />}
      />

      {editing && (
        <FormModal
          title={t("Edit supplier")}
          fields={fields}
          schema={supplierSchema}
          record={editing}
          onSave={saveSupplier}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmModal
          title={t("Delete supplier?")}
          message={t("{name} will be removed.", { name: deleting.name })}
          onConfirm={() => remove("suppliers", deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </AppLayout>
  );
};

export default SuppliersPage;
