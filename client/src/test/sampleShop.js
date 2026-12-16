import { gstTotals } from "../utilities/gst";

// The server's sample shop (server/SimpleBooks.Api/Data/DemoData.cs), in the shapes the app uses.
// Dates count from today, as they do there.
const fromToday = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
};

const customers = [
  { id: "c1", name: "John Doe", company: "Winston", phone: "+91 88899 90000" },
  { id: "c2", name: "Sharma Traders", company: "Sharma Traders", phone: "+91 90000 00002" },
  { id: "c3", name: "Mehta Stores", company: "Mehta Stores", phone: "+91 90000 00003" },
  { id: "c4", name: "Rao Electricals", company: "Rao Electricals", phone: "+91 90000 00005" },
].map((c) => ({ ...c, email: "", gstin: "", state: "", balance: 0 }));

const products = [
  { id: "p1", name: "A4 Paper Ream", sku: "PAP-A4", hsn: "4802", stock: 84, min: 20, price: 320 },
  { id: "p2", name: "Printer Ink", sku: "INK-BK", hsn: "3215", stock: 3, min: 10, price: 650 },
  { id: "p3", name: "Stapler", sku: "STP-01", hsn: "8472", stock: 0, min: 5, price: 120 },
  { id: "p4", name: "Office Chair", sku: "CHR-01", hsn: "9401", stock: 12, min: 3, price: 2000 },
].map((p) => ({ ...p, gstRate: 18 }));

const item = (productId, qty) => {
  const { name, price, gstRate, hsn } = products.find((p) => p.id === productId);
  return { productId, name, price, gstRate, hsn, qty };
};

// paid lists payments as { daysAgo, mode, amount, reference }. One without an amount pays what's left.
const invoice = ({ id, customerId, daysAgo, dueInDays, items, paid = [] }) => {
  const amount = gstTotals(items, false).total;
  let left = amount;
  const payments = paid.map(({ daysAgo: paidDaysAgo, amount: part = left, mode, reference = "" }, n) => {
    left = Math.round((left - part) * 100) / 100;
    return { id: `${id}-${n + 1}`, date: fromToday(-paidDaysAgo), amount: part, mode, reference };
  });
  return {
    id,
    serverId: id,
    customerId,
    customer: customers.find((c) => c.id === customerId).name,
    customerGstin: "",
    customerState: "",
    interState: false,
    date: fromToday(-daysAgo),
    due: fromToday(dueInDays),
    items,
    amount,
    payments,
  };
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

export const sampleShop = () => ({
  profile: {
    businessName: "Shree Office Supplies",
    address: "12 MG Road, Pune",
    phone: "+91 98765 43210",
    email: "billing@example.com",
    gstin: "27ABCDE1234F1Z5",
    state: "Maharashtra",
    upiId: "shreeoffice@example",
  },
  subscription: { plan: "free", billing: "demo" },
  staff: [
    { id: "guest-admin", name: "Guest Admin", email: "guest-admin@simplebooks.invalid", role: "admin", joined: false },
    { id: "u2", name: "Priya Nair", email: "priya@example.com", role: "staff", joined: false },
    { id: "u3", name: "Rahul Shah", email: "rahul@example.com", role: "staff", joined: true },
  ],
  customers: structuredClone(customers),
  suppliers: [
    { id: "s1", name: "Apex Paper Co.", contact: "Suresh Nair", phone: "+91 90000 00011", email: "", payable: 12500 },
    { id: "s2", name: "Bright Inks", contact: "Neha Jain", phone: "+91 90000 00012", email: "", payable: 0 },
  ],
  products: structuredClone(products),
  invoices: [
    invoice({ id: "INV-1044", customerId: "c1", daysAgo: 3, dueInDays: 14, items: [item("p4", 1)] }),
    invoice({
      id: "INV-1043",
      customerId: "c3",
      daysAgo: 4,
      dueInDays: 10,
      items: [item("p2", 10), item("p4", 1)],
      paid: [{ daysAgo: 1, mode: "UPI", amount: 5000, reference: "434812345678" }],
    }),
    invoice({
      id: "INV-1042",
      customerId: "c2",
      daysAgo: 6,
      dueInDays: 8,
      items: [item("p1", 30), item("p3", 20)],
      paid: [{ daysAgo: 2, mode: "Bank transfer", reference: "NEFT N348260012345" }],
    }),
    invoice({ id: "INV-1041", customerId: "c4", daysAgo: 24, dueInDays: -10, items: [item("p1", 10)] }),
    ...history
      .map(([daysAgo, customerId, lines], n) =>
        invoice({
          id: `INV-${1023 + n}`,
          customerId,
          daysAgo,
          dueInDays: 15 - daysAgo,
          items: lines.map(([productId, qty]) => item(productId, qty)),
          paid: [{ daysAgo: daysAgo - 5, mode: SAMPLE_MODES[n % SAMPLE_MODES.length] }],
        }),
      )
      .reverse(),
  ],
});
