import { useState } from "react";
import AddSupplierModal from "./AddSupplierModal";
import AppLayout from "./AppLayout";
import DataTable, { Badge } from "./DataTable";
import { formatCurrency } from "../../utilities/formatCurrency";

// Sample data: replace with your API
const sampleSuppliers = [
  {
    id: 1,
    name: "Apex Paper Co.",
    contact: "Suresh Nair",
    phone: "+91 90000 00011",
    payable: 12500,
  },
  {
    id: 2,
    name: "Bright Inks",
    contact: "Neha Jain",
    phone: "+91 90000 00012",
    payable: 0,
  },
  {
    id: 3,
    name: "City Stationers",
    contact: "Imran Khan",
    phone: "+91 90000 00013",
    payable: 4800,
  },
];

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
      s.payable ? (
        <Badge tone="warn">{formatCurrency(s.payable)}</Badge>
      ) : (
        <Badge tone="good">Settled</Badge>
      ),
  },
];

const SuppliersPage = () => {
  const [suppliers, setSuppliers] = useState(sampleSuppliers);
  const addSupplier = (values) =>
    setSuppliers((list) => [
      ...list,
      { ...values, id: Date.now(), payable: Number(values.payable) },
    ]);

  return (
    <AppLayout
      title="Suppliers"
      subtitle="Who you buy from and what you owe them"
      action="Add supplier"
      modal={(close) => (
        <AddSupplierModal onClose={close} onSave={addSupplier} />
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
      />
    </AppLayout>
  );
};

export default SuppliersPage;
