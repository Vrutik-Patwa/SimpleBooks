import { useState } from "react";
import AppLayout from "../../Components/AppLayout";
import DataTable, { Badge } from "../../Components/DataTable";
import FormModal from "../../Components/FormModal";
import ConfirmModal from "../../Components/ConfirmModal";
import RowActions from "../../Components/RowActions";
import CsvTools from "../../Components/CsvTools";
import { useData } from "../../context/DataContext";
import { t } from "../../i18n";
import { productSchema } from "../../schemas/forms";
import { GST_RATES } from "../../utilities/gst";
import { formatCurrency } from "../../utilities/formatCurrency";
import { listCsv } from "../../utilities/csv";

const fields = [
  { name: "name", label: "Product name" },
  { name: "sku", label: "SKU" },
  { name: "price", label: "Price before GST (₹)", type: "number" },
  { name: "gstRate", label: "GST rate (%)", options: GST_RATES, initial: 18 },
  { name: "hsn", label: "HSN code (optional)" },
  { name: "stock", label: "Quantity in stock", type: "number" },
  { name: "min", label: "Low stock alert at", type: "number", initial: 5 },
];

const status = (p) => {
  if (p.stock <= 0) return <Badge tone="bad">{t("Out of stock")}</Badge>;
  if (p.stock <= p.min) return <Badge tone="warn">{t("Low")}</Badge>;
  return <Badge tone="good">{t("In stock")}</Badge>;
};

const InventoryPage = () => {
  const { products, save, remove } = useData();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const csv = listCsv({
    noun: "product",
    fields,
    schema: productSchema,
    matchBy: "sku",
  });

  const saveProduct = (values) =>
    save("products", {
      ...values,
      price: Number(values.price),
      gstRate: Number(values.gstRate),
      stock: Number(values.stock),
      min: Number(values.min),
    });

  const columns = [
    {
      label: t("Product"),
      render: (p) => <span className="font-medium">{p.name}</span>,
    },
    { label: "SKU", render: (p) => p.sku },
    { label: t("Price"), right: true, render: (p) => formatCurrency(p.price) },
    { label: "GST", right: true, render: (p) => `${p.gstRate ?? 0}%` },
    { label: t("Quantity"), right: true, render: (p) => p.stock },
    { label: t("Status"), right: true, render: status },
    {
      label: "",
      right: true,
      render: (p) => (
        <RowActions
          label={p.name}
          onEdit={() => setEditing(p)}
          onDelete={() => setDeleting(p)}
        />
      ),
    },
  ];

  return (
    <AppLayout
      title={t("Inventory")}
      subtitle={t("Stock levels for all your products")}
      action={t("Add product")}
      modal={(close) => (
        <FormModal
          title={t("Add product")}
          fields={fields}
          schema={productSchema}
          onSave={saveProduct}
          onClose={close}
        />
      )}
      stats={[
        [t("Products"), products.length],
        [
          t("Low or out of stock"),
          products.filter((p) => p.stock <= p.min).length,
        ],
        [
          t("Stock value"),
          formatCurrency(
            products.reduce((sum, p) => sum + p.stock * p.price, 0),
          ),
        ],
      ]}
    >
      <DataTable
        columns={columns}
        rows={products}
        searchKeys={["name", "sku"]}
        placeholder={t("Search products")}
        emptyText={t("No products yet. Add your first one.")}
        tools={<CsvTools type="products" format={csv} />}
      />

      {editing && (
        <FormModal
          title={t("Edit product")}
          fields={fields}
          schema={productSchema}
          record={editing}
          onSave={saveProduct}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmModal
          title={t("Delete product?")}
          message={t("{name} will be removed. Old invoices still show it.", {
            name: deleting.name,
          })}
          onConfirm={() => remove("products", deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </AppLayout>
  );
};

export default InventoryPage;
