import { useState } from "react";
import AppLayout from "../../Components/AppLayout";
import DataTable, { Badge } from "../../Components/DataTable";
import FormModal from "../../Components/FormModal";
import ConfirmModal from "../../Components/ConfirmModal";
import RowActions from "../../Components/RowActions";
import { useData } from "../../context/DataContext";
import { productSchema } from "../../schemas/forms";
import { GST_RATES } from "../../utilities/gst";
import { formatCurrency } from "../../utilities/formatCurrency";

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
  if (p.stock <= 0) return <Badge tone="bad">Out of stock</Badge>;
  if (p.stock <= p.min) return <Badge tone="warn">Low</Badge>;
  return <Badge tone="good">In stock</Badge>;
};

const InventoryPage = () => {
  const { products, save, remove } = useData();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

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
      label: "Product",
      render: (p) => <span className="font-medium">{p.name}</span>,
    },
    { label: "SKU", render: (p) => p.sku },
    { label: "Price", right: true, render: (p) => formatCurrency(p.price) },
    { label: "GST", right: true, render: (p) => `${p.gstRate ?? 0}%` },
    { label: "Quantity", right: true, render: (p) => p.stock },
    { label: "Status", right: true, render: status },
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
      title="Inventory"
      subtitle="Stock levels for all your products"
      action="Add product"
      modal={(close) => (
        <FormModal
          title="Add product"
          fields={fields}
          schema={productSchema}
          onSave={saveProduct}
          onClose={close}
        />
      )}
      stats={[
        ["Products", products.length],
        [
          "Low or out of stock",
          products.filter((p) => p.stock <= p.min).length,
        ],
        [
          "Stock value",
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
        placeholder="Search products"
        emptyText="No products yet. Add your first one."
      />

      {editing && (
        <FormModal
          title="Edit product"
          fields={fields}
          schema={productSchema}
          record={editing}
          onSave={saveProduct}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmModal
          title="Delete product?"
          message={`${deleting.name} will be removed. Old invoices still show it.`}
          onConfirm={() => remove("products", deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </AppLayout>
  );
};

export default InventoryPage;
