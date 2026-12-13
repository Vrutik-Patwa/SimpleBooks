import { createContext, useContext, useEffect, useState } from "react";

// Frontend-only store, saved in this browser. Later, replace these actions with API calls.
const STORAGE_KEY = "simplebooks-data-v1";

const item = (productId, name, price, qty) => ({ productId, name, price, qty });

const sample = {
  customers: [
    {
      id: "c1",
      name: "John Doe",
      company: "Winston",
      phone: "+91 88899 90000",
      email: "",
      balance: 0,
    },
    {
      id: "c2",
      name: "Sharma Traders",
      company: "Sharma Traders",
      phone: "+91 90000 00002",
      email: "",
      balance: 0,
    },
    {
      id: "c3",
      name: "Mehta Stores",
      company: "Mehta Stores",
      phone: "+91 90000 00003",
      email: "",
      balance: 0,
    },
    {
      id: "c4",
      name: "Rao Electricals",
      company: "Rao Electricals",
      phone: "+91 90000 00005",
      email: "",
      balance: 0,
    },
  ],
  suppliers: [
    {
      id: "s1",
      name: "Apex Paper Co.",
      contact: "Suresh Nair",
      phone: "+91 90000 00011",
      email: "",
      payable: 12500,
    },
    {
      id: "s2",
      name: "Bright Inks",
      contact: "Neha Jain",
      phone: "+91 90000 00012",
      email: "",
      payable: 0,
    },
  ],
  products: [
    {
      id: "p1",
      name: "A4 Paper Ream",
      sku: "PAP-A4",
      stock: 84,
      min: 20,
      price: 320,
    },
    {
      id: "p2",
      name: "Printer Ink",
      sku: "INK-BK",
      stock: 3,
      min: 10,
      price: 650,
    },
    { id: "p3", name: "Stapler", sku: "STP-01", stock: 0, min: 5, price: 120 },
    {
      id: "p4",
      name: "Office Chair",
      sku: "CHR-01",
      stock: 12,
      min: 3,
      price: 2000,
    },
  ],
  invoices: [
    {
      id: "INV-1044",
      customerId: "c1",
      customer: "John Doe",
      date: "2026-12-11",
      due: "2026-12-28",
      amount: 2000,
      paid: false,
      items: [item("p4", "Office Chair", 2000, 1)],
    },
    {
      id: "INV-1043",
      customerId: "c3",
      customer: "Mehta Stores",
      date: "2026-12-10",
      due: "2026-12-24",
      amount: 8500,
      paid: false,
      items: [
        item("p2", "Printer Ink", 650, 10),
        item("p4", "Office Chair", 2000, 1),
      ],
    },
    {
      id: "INV-1042",
      customerId: "c2",
      customer: "Sharma Traders",
      date: "2026-12-08",
      due: "2026-12-22",
      amount: 12000,
      paid: true,
      items: [
        item("p1", "A4 Paper Ream", 320, 30),
        item("p3", "Stapler", 120, 20),
      ],
    },
    {
      id: "INV-1041",
      customerId: "c4",
      customer: "Rao Electricals",
      date: "2026-11-20",
      due: "2026-12-04",
      amount: 3200,
      paid: false,
      items: [item("p1", "A4 Paper Ream", 320, 10)],
    },
  ],
};

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? sample;
  } catch {
    return sample;
  }
};

export const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

export const statusOf = (invoice) => {
  if (invoice.paid) return "Paid";
  return invoice.due < today() ? "Overdue" : "Pending";
};

// direction: -1 takes items out of stock, +1 puts them back
const moveStock = (products, items, direction) =>
  products.map((p) => {
    const qty = items
      .filter((i) => i.productId === p.id)
      .reduce((sum, i) => sum + i.qty, 0);
    return qty ? { ...p, stock: p.stock + direction * qty } : p;
  });

const DataContext = createContext(null);

export const DataProvider = ({ children }) => {
  const [data, setData] = useState(load);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setError("");
    } catch {
      setError("Your changes could not be saved in this browser.");
    }
  }, [data]);

  // type: "customers", "suppliers" or "products". Adds, or updates if the id exists.
  const save = (type, record) =>
    setData((d) => {
      const exists = d[type].some((r) => r.id === record.id);
      const list = exists
        ? d[type].map((r) => (r.id === record.id ? { ...r, ...record } : r))
        : [...d[type], { ...record, id: String(Date.now()) }];
      return { ...d, [type]: list };
    });

  const remove = (type, id) =>
    setData((d) => ({ ...d, [type]: d[type].filter((r) => r.id !== id) }));

  const saveInvoice = (invoice) =>
    setData((d) => {
      const old = d.invoices.find((i) => i.id === invoice.id);
      const stock = old ? moveStock(d.products, old.items, 1) : d.products;
      const nextNumber =
        Math.max(1000, ...d.invoices.map((i) => Number(i.id.split("-")[1]))) +
        1;
      const invoices = old
        ? d.invoices.map((i) => (i.id === old.id ? { ...i, ...invoice } : i))
        : [
            { ...invoice, id: `INV-${nextNumber}`, date: today(), paid: false },
            ...d.invoices,
          ];
      return { ...d, invoices, products: moveStock(stock, invoice.items, -1) };
    });

  const removeInvoice = (id) =>
    setData((d) => {
      const old = d.invoices.find((i) => i.id === id);
      if (!old) return d;
      return {
        ...d,
        invoices: d.invoices.filter((i) => i.id !== id),
        products: moveStock(d.products, old.items, 1),
      };
    });

  const setPaid = (id, paid) =>
    setData((d) => ({
      ...d,
      invoices: d.invoices.map((i) => (i.id === id ? { ...i, paid } : i)),
    }));

  // "loading" stays false until data comes from a server
  const value = {
    ...data,
    loading: false,
    error,
    save,
    remove,
    saveInvoice,
    removeInvoice,
    setPaid,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => useContext(DataContext);
