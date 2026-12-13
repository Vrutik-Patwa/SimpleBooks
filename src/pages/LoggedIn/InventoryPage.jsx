import { useState } from "react";
import AddProductModal from "./AddProductModal";
import AppLayout from "./AppLayout";
import DataTable, { Badge } from "./DataTable";
import { formatCurrency } from "../../utilities/formatCurrency";

// Sample data: replace with your API
export const products = [
  {
    id: 1,
    name: "A4 Paper Ream",
    sku: "PAP-A4",
    stock: 84,
    min: 20,
    price: 320,
  },
  { id: 2, name: "Printer Ink", sku: "INK-BK", stock: 3, min: 10, price: 650 },
  { id: 3, name: "Stapler", sku: "STP-01", stock: 0, min: 5, price: 120 },
  { id: 4, name: "Notebook", sku: "NTB-200", stock: 140, min: 30, price: 60 },
];

const status = (p) => {
  if (p.stock === 0) return <Badge tone="bad">Out of stock</Badge>;
  if (p.stock <= p.min) return <Badge tone="warn">Low</Badge>;
  return <Badge tone="good">In stock</Badge>;
};

const columns = [
  {
    label: "Product",
    render: (p) => <span className="font-medium">{p.name}</span>,
  },
  { label: "SKU", render: (p) => p.sku },
  { label: "Price", right: true, render: (p) => formatCurrency(p.price) },
  { label: "Quantity", right: true, render: (p) => p.stock },
  { label: "Status", right: true, render: status },
];

const InventoryPage = () => {
  const [items, setItems] = useState(products);
  const addProduct = (values) =>
    setItems((list) => [
      ...list,
      {
        ...values,
        id: Date.now(),
        price: Number(values.price),
        stock: Number(values.stock),
        min: Number(values.min),
      },
    ]);

  return (
    <AppLayout
      title="Inventory"
      subtitle="Stock levels for all your products"
      action="Add product"
      modal={(close) => <AddProductModal onClose={close} onSave={addProduct} />}
      stats={[
        ["Products", items.length],
        ["Low or out of stock", items.filter((p) => p.stock <= p.min).length],
        [
          "Stock value",
          formatCurrency(items.reduce((sum, p) => sum + p.stock * p.price, 0)),
        ],
      ]}
    >
      <DataTable
        columns={columns}
        rows={items}
        searchKeys={["name", "sku"]}
        placeholder="Search products"
      />
    </AppLayout>
  );
};

export default InventoryPage;
