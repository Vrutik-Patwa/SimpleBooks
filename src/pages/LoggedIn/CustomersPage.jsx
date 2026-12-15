import { useState } from "react";
import AppLayout from "../../Components/AppLayout";
import DataTable, { Badge } from "../../Components/DataTable";
import FormModal from "../../Components/FormModal";
import ConfirmModal from "../../Components/ConfirmModal";
import RowActions from "../../Components/RowActions";
import CsvTools from "../../Components/CsvTools";
import StatementModal from "../../Components/StatementModal";
import { useData } from "../../context/DataContext";
import { t } from "../../i18n";
import { customerSchema } from "../../schemas/forms";
import { STATES } from "../../utilities/gst";
import { formatCurrency } from "../../utilities/formatCurrency";
import { listCsv } from "../../utilities/csv";
import { customerDue } from "../../utilities/payments";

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
  const [viewing, setViewing] = useState(null);
  const csv = listCsv({
    noun: "customer",
    fields,
    schema: customerSchema,
    matchBy: "name",
  });

  const saveCustomer = (values) =>
    save("customers", {
      ...values,
      gstin: values.gstin.trim().toUpperCase(),
      balance: Number(values.balance),
    });

  const rows = customers.map((c) => ({
    ...c,
    count: invoices.filter((i) => i.customerId === c.id).length,
    due: customerDue(c, invoices),
  }));

  const columns = [
    {
      label: t("Customer"),
      render: (c) => <span className="font-medium">{c.name}</span>,
    },
    { label: t("Company"), render: (c) => c.company },
    { label: t("Phone"), render: (c) => c.phone },
    { label: t("Invoices"), right: true, render: (c) => c.count },
    {
      label: t("Balance"),
      right: true,
      render: (c) =>
        c.due > 0 ? (
          <Badge tone="warn">{formatCurrency(c.due)}</Badge>
        ) : (
          <Badge tone="good">{t("Clear")}</Badge>
        ),
    },
    {
      label: "",
      right: true,
      render: (c) => (
        <RowActions
          label={c.name}
          onView={() => setViewing(c)}
          viewLabel={t("Statement")}
          viewName={t("Statement for {name}", { name: c.name })}
          onEdit={() => setEditing(c)}
          onDelete={() => setDeleting(c)}
        />
      ),
    },
  ];

  return (
    <AppLayout
      title={t("Customers")}
      subtitle={t("Who buys from you and who still has to pay")}
      action={t("Add customer")}
      modal={(close) => (
        <FormModal
          title={t("Add customer")}
          fields={fields}
          schema={customerSchema}
          onSave={saveCustomer}
          onClose={close}
        />
      )}
      stats={[
        [t("Total customers"), rows.length],
        [t("With dues"), rows.filter((c) => c.due > 0).length],
        [
          t("Outstanding"),
          formatCurrency(rows.reduce((sum, c) => sum + c.due, 0)),
        ],
      ]}
    >
      <DataTable
        columns={columns}
        rows={rows}
        searchKeys={["name", "company", "phone"]}
        placeholder={t("Search customers")}
        emptyText={t("No customers yet. Add your first one.")}
        tools={<CsvTools type="customers" format={csv} />}
      />

      {viewing && (
        <StatementModal customer={viewing} onClose={() => setViewing(null)} />
      )}
      {editing && (
        <FormModal
          title={t("Edit customer")}
          fields={fields}
          schema={customerSchema}
          record={editing}
          onSave={saveCustomer}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmModal
          title={t("Delete customer?")}
          message={
            deleting.due > 0
              ? t(
                  "{name} will be removed. Their invoices are kept, and they still owe {amount}.",
                  { name: deleting.name, amount: formatCurrency(deleting.due) },
                )
              : t("{name} will be removed. Their invoices are kept.", {
                  name: deleting.name,
                })
          }
          onConfirm={() => remove("customers", deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </AppLayout>
  );
};

export default CustomersPage;
