import { createContext, useContext, useEffect, useState } from "react";
import { gstTotals } from "../utilities/gst";
import { balanceOf, paidOf, withPayments } from "../utilities/payments";

// Frontend-only store, saved in this browser. Later, replace these actions with API calls.
const STORAGE_KEY = "simplebooks-data-v1";

// Sample dates count from today, so the demo never looks out of date
const fromToday = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
};

const customers = [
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
];

const products = [
  {
    id: "p1",
    name: "A4 Paper Ream",
    sku: "PAP-A4",
    hsn: "4802",
    stock: 84,
    min: 20,
    price: 320,
    gstRate: 18,
  },
  {
    id: "p2",
    name: "Printer Ink",
    sku: "INK-BK",
    hsn: "3215",
    stock: 3,
    min: 10,
    price: 650,
    gstRate: 18,
  },
  {
    id: "p3",
    name: "Stapler",
    sku: "STP-01",
    hsn: "8472",
    stock: 0,
    min: 5,
    price: 120,
    gstRate: 18,
  },
  {
    id: "p4",
    name: "Office Chair",
    sku: "CHR-01",
    hsn: "9401",
    stock: 12,
    min: 3,
    price: 2000,
    gstRate: 18,
  },
];

const item = (productId, qty) => {
  const { name, price, gstRate, hsn } = products.find((p) => p.id === productId);
  return { productId, name, price, gstRate, hsn, qty };
};

// Totals include GST. paid lists payments as { daysAgo, mode, amount, reference },
// and a payment without an amount pays whatever is left.
const finish = ({ paid = [], ...invoice }) => {
  const amount = gstTotals(invoice.items).total;
  let left = amount;
  const payments = paid.map(({ daysAgo, amount: part = left, ...rest }, n) => {
    left = Math.round((left - part) * 100) / 100;
    return { id: `${invoice.id}-${n + 1}`, date: fromToday(-daysAgo), amount: part, ...rest };
  });
  return { ...invoice, amount, payments };
};

const SAMPLE_MODES = ["UPI", "Bank transfer", "UPI", "Cash", "Cheque"];

// Paid invoices from the six months before, oldest first: [days ago, customer, [[product, quantity]]]
const history = [
  [190, "c2", [["p1", 20], ["p3", 8]]],
  [178, "c3", [["p2", 6], ["p4", 1]]],
  [170, "c4", [["p1", 10]]],
  [160, "c2", [["p1", 24], ["p3", 6]]],
  [150, "c1", [["p4", 2]]],
  [140, "c3", [["p1", 10], ["p2", 8]]],
  [130, "c4", [["p1", 12], ["p2", 3]]],
  [118, "c2", [["p1", 20], ["p3", 10]]],
  [108, "c3", [["p2", 4], ["p4", 1]]],
  [100, "c2", [["p1", 25], ["p3", 9]]],
  [90, "c1", [["p4", 2], ["p2", 4]]],
  [80, "c3", [["p1", 13], ["p2", 5]]],
  [70, "c2", [["p1", 26], ["p3", 12]]],
  [60, "c4", [["p1", 14], ["p2", 4]]],
  [50, "c3", [["p2", 6], ["p4", 2]]],
  [40, "c2", [["p1", 22], ["p3", 14]]],
  [32, "c3", [["p2", 12], ["p4", 1]]],
  [27, "c1", [["p1", 12], ["p4", 2]]],
];

const pastInvoice = ([daysAgo, customerId, lines], index) => ({
  id: `INV-${1023 + index}`,
  customerId,
  customer: customers.find((c) => c.id === customerId).name,
  date: fromToday(-daysAgo),
  due: fromToday(15 - daysAgo),
  paid: [{ daysAgo: daysAgo - 5, mode: SAMPLE_MODES[index % SAMPLE_MODES.length] }],
  items: lines.map(([productId, qty]) => item(productId, qty)),
});

const sample = {
  // Sample users: later these come from your API
  staff: [
    { id: "u1", name: "Owner", email: "owner@example.com", role: "admin" },
    { id: "u2", name: "Priya Nair", email: "priya@example.com", role: "staff" },
    { id: "u3", name: "Rahul Shah", email: "rahul@example.com", role: "staff" },
  ],
  profile: {
    businessName: "Shree Office Supplies",
    address: "12 MG Road, Pune",
    phone: "+91 98765 43210",
    email: "billing@example.com",
    gstin: "27ABCDE1234F1Z5",
    state: "Maharashtra",
    // "example" is not a real UPI handle, so scanning the sample QR can't pay anyone
    upiId: "shreeoffice@example",
  },
  // A paid plan also has period ("monthly" or "yearly"), since, and via ("stripe" or "demo")
  subscription: { plan: "free" },
  customers,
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
  products,
  invoices: [
    {
      id: "INV-1044",
      customerId: "c1",
      customer: "John Doe",
      date: fromToday(-3),
      due: fromToday(14),
      items: [item("p4", 1)],
    },
    {
      id: "INV-1043",
      customerId: "c3",
      customer: "Mehta Stores",
      date: fromToday(-4),
      due: fromToday(10),
      paid: [{ daysAgo: 1, mode: "UPI", amount: 5000, reference: "434812345678" }],
      items: [item("p2", 10), item("p4", 1)],
    },
    {
      id: "INV-1042",
      customerId: "c2",
      customer: "Sharma Traders",
      date: fromToday(-6),
      due: fromToday(8),
      paid: [{ daysAgo: 2, mode: "Bank transfer", reference: "NEFT N348260012345" }],
      items: [item("p1", 30), item("p3", 20)],
    },
    {
      id: "INV-1041",
      customerId: "c4",
      customer: "Rao Electricals",
      date: fromToday(-24),
      due: fromToday(-10),
      items: [item("p1", 10)],
    },
    ...history.map(pastInvoice).reverse(),
  ].map(finish),
};

// Brings data saved by an older version, or an old backup, up to date
const upgrade = (data) => ({ ...data, invoices: data.invoices.map(withPayments) });

const load = () => {
  try {
    // Spread so data saved by an older version still gets new fields
    const data = upgrade({ ...sample, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) });
    // Older versions saved an empty placeholder profile that nobody filled in
    const { businessName, ...rest } = data.profile;
    if (
      businessName === "Your Business Name" &&
      Object.values(rest).every((value) => !value)
    ) {
      data.profile = sample.profile;
    }
    return data;
  } catch {
    return sample;
  }
};

export const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

export const statusOf = (invoice) => {
  if (balanceOf(invoice) === 0) return "Paid";
  if (invoice.due < today()) return "Overdue";
  return paidOf(invoice) > 0 ? "Part paid" : "Pending";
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

  // Demo only: replace with the role of the logged-in user from your backend
  const [role, setRole] = useState(() => {
    try {
      return localStorage.getItem("simplebooks-role") ?? "admin";
    } catch {
      return "admin";
    }
  });
  const isAdmin = role === "admin";

  useEffect(() => {
    try {
      localStorage.setItem("simplebooks-role", role);
    } catch {
      // the role just resets on reload
    }
  }, [role]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setError("");
    } catch {
      setError("Your changes could not be saved in this browser.");
    }
  }, [data]);

  // type: "customers", "suppliers" or "products". Adds, or updates if the id exists.
  // Anyone can add. Only an admin can change an existing record.
  const save = (type, record) =>
    setData((d) => {
      const exists = d[type].some((r) => r.id === record.id);
      if (exists && !isAdmin) return d;
      const list = exists
        ? d[type].map((r) => (r.id === record.id ? { ...r, ...record } : r))
        : [...d[type], { ...record, id: String(Date.now()) }];
      return { ...d, [type]: list };
    });

  const remove = (type, id) =>
    isAdmin &&
    setData((d) => ({ ...d, [type]: d[type].filter((r) => r.id !== id) }));

  const saveInvoice = (invoice) =>
    setData((d) => {
      const old = d.invoices.find((i) => i.id === invoice.id);
      if (old && !isAdmin) return d;
      const stock = old ? moveStock(d.products, old.items, 1) : d.products;
      // Imported invoices can use their own numbering, so only INV-#### counts here
      const nextNumber =
        Math.max(
          1000,
          ...d.invoices.map((i) => Number(/^INV-(\d+)$/.exec(i.id)?.[1] ?? 0)),
        ) + 1;
      const invoices = old
        ? d.invoices.map((i) => (i.id === old.id ? { ...i, ...invoice } : i))
        : [
            { ...invoice, id: `INV-${nextNumber}`, date: today(), payments: [] },
            ...d.invoices,
          ];
      return { ...d, invoices, products: moveStock(stock, invoice.items, -1) };
    });

  const removeInvoice = (id) =>
    isAdmin &&
    setData((d) => {
      const old = d.invoices.find((i) => i.id === id);
      if (!old) return d;
      return {
        ...d,
        invoices: d.invoices.filter((i) => i.id !== id),
        products: moveStock(d.products, old.items, 1),
      };
    });

  const saveProfile = (profile) =>
    isAdmin && setData((d) => ({ ...d, profile }));

  const setSubscription = (subscription) =>
    isAdmin && setData((d) => ({ ...d, subscription }));

  const changePayments = (invoiceId, change) =>
    isAdmin &&
    setData((d) => ({
      ...d,
      invoices: d.invoices.map((i) =>
        i.id === invoiceId ? { ...i, payments: change(i.payments ?? []) } : i,
      ),
    }));

  // Admins only. payment: { date, amount, mode, reference }
  const addPayment = (invoiceId, payment) =>
    changePayments(invoiceId, (list) => [
      ...list,
      { ...payment, id: String(Date.now()) },
    ]);

  const removePayment = (invoiceId, paymentId) =>
    changePayments(invoiceId, (list) => list.filter((p) => p.id !== paymentId));

  // Admins only. There must always be at least one admin.
  const setStaffRole = (id, newRole) =>
    isAdmin &&
    setData((d) => {
      const staff = d.staff.map((u) =>
        u.id === id ? { ...u, role: newRole } : u,
      );
      return staff.some((u) => u.role === "admin") ? { ...d, staff } : d;
    });

  // Admins only, for CSV imports. A record whose id exists updates it, the rest are added.
  const importRecords = (type, records) =>
    isAdmin &&
    setData((d) => {
      const byId = new Map(records.filter((r) => r.id).map((r) => [r.id, r]));
      const ids = new Set(d[type].map((r) => r.id));
      const stamp = Date.now();
      const added = records
        .filter((r) => !ids.has(r.id))
        .map((r, i) => ({ ...r, id: r.id || `${stamp}-${i}` }));
      return {
        ...d,
        [type]: [
          ...d[type].map((r) => (byId.has(r.id) ? { ...r, ...byId.get(r.id) } : r)),
          ...added,
        ],
      };
    });

  // Admins only. Replace everything with a backup file, or go back to the sample data.
  const restore = (backup) => isAdmin && setData(upgrade({ ...sample, ...backup }));
  const resetDemo = () => isAdmin && setData(sample);

  // "loading" stays false until data comes from a server
  const value = {
    ...data,
    loading: false,
    error,
    save,
    remove,
    saveInvoice,
    removeInvoice,
    addPayment,
    removePayment,
    saveProfile,
    setSubscription,
    setStaffRole,
    importRecords,
    getBackup: () => data,
    restore,
    resetDemo,
    role,
    setRole,
    isAdmin,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => useContext(DataContext);
