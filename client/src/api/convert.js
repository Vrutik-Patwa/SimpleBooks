import { paidOf, withPayments } from "../utilities/payments";

// The server's records in the shapes the pages use, and back. Forms use "" for an empty
// field where the server uses null.

const text = (value) => value ?? "";

const isGuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value ?? "");

// Ids made in the browser, like "c1", mean nothing to the server
const serverId = (id) => (isGuid(id) ? id : undefined);

export const toCustomer = (c) => ({
  id: c.id,
  name: c.name,
  company: text(c.company),
  phone: c.phone,
  email: text(c.email),
  gstin: text(c.gstin),
  state: text(c.state),
  balance: c.openingBalance,
});

export const fromCustomer = (c) => ({
  id: serverId(c.id),
  name: c.name,
  company: c.company,
  phone: c.phone,
  email: c.email,
  gstin: c.gstin,
  state: c.state,
  openingBalance: Number(c.balance ?? 0),
});

export const toSupplier = (s) => ({
  id: s.id,
  name: s.name,
  contact: text(s.contact),
  phone: s.phone,
  email: text(s.email),
  payable: s.payable,
});

export const fromSupplier = (s) => ({
  id: serverId(s.id),
  name: s.name,
  contact: s.contact,
  phone: s.phone,
  email: s.email,
  payable: Number(s.payable ?? 0),
});

export const toProduct = (p) => ({
  id: p.id,
  name: p.name,
  sku: p.sku,
  hsn: text(p.hsn),
  price: p.price,
  gstRate: p.gstRate,
  stock: p.stock,
  min: p.lowStockAlert,
});

export const fromProduct = (p) => ({
  id: serverId(p.id),
  name: p.name,
  sku: p.sku,
  hsn: p.hsn,
  price: Number(p.price ?? 0),
  gstRate: Number(p.gstRate ?? 0),
  stock: Number(p.stock ?? 0),
  lowStockAlert: Number(p.min ?? 0),
});

// The app knows an invoice by its number. The server's id comes along for saving it.
export const toInvoice = (i) => ({
  id: i.number,
  serverId: i.id,
  customerId: text(i.customerId),
  customer: i.customerName,
  customerGstin: text(i.customerGstin),
  customerState: text(i.customerState),
  interState: i.interState,
  date: i.date,
  due: i.dueDate,
  amount: i.total,
  items: i.items.map((item) => ({
    productId: text(item.productId),
    name: item.name,
    price: item.price,
    gstRate: item.gstRate,
    hsn: text(item.hsn),
    qty: item.quantity,
  })),
  payments: i.payments.map((p) => ({
    id: p.id,
    date: p.date,
    amount: p.amount,
    mode: p.mode,
    reference: text(p.reference),
  })),
});

// The server works out the rest, from its own customers and products
export const fromInvoice = (invoice) => ({
  customerId: invoice.customerId,
  dueDate: invoice.due,
  items: invoice.items.map((i) => ({ productId: i.productId, quantity: Number(i.qty) })),
});

// An invoice read from a CSV file, which can bring its own number, prices and payments
export const fromImportedInvoice = (invoice) => ({
  number: invoice.id,
  customerId: invoice.customerId,
  date: invoice.date,
  dueDate: invoice.due,
  items: invoice.items.map((i) => ({
    productId: i.productId,
    quantity: Number(i.qty),
    price: Number(i.price),
    gstRate: Number(i.gstRate ?? 0),
  })),
  amountPaid: paidOf(invoice),
});

export const toProfile = (b) => ({
  businessName: b.name,
  address: text(b.address),
  phone: text(b.phone),
  email: text(b.email),
  gstin: text(b.gstin),
  state: text(b.state),
  upiId: text(b.upiId),
});

export const fromProfile = (p) => ({
  name: p.businessName,
  address: p.address,
  phone: p.phone,
  email: p.email,
  gstin: p.gstin,
  state: p.state,
  upiId: p.upiId,
});

// billing: "stripe" when paid plans are bought through Stripe, "demo" when they switch without a
// payment, as for guests, and "off" when they can't be had yet
export const toSubscription = (b) => ({
  ...(b.plan === "free"
    ? { plan: "free" }
    : { plan: b.plan, period: b.planPeriod, since: b.planSince, via: b.planVia }),
  billing: b.billing,
});

// A backup from before SimpleBooks had a server, or what that version saved in this browser,
// in the shape the server restores. Records get new ids, and invoices keep pointing at theirs.
export const fromOldData = (data) => {
  const ids = new Map();
  const newId = (oldId) => {
    if (!ids.has(oldId)) ids.set(oldId, crypto.randomUUID());
    return ids.get(oldId);
  };
  const known = (oldId) => (ids.has(oldId) ? ids.get(oldId) : null);
  const { businessName, ...profile } = data.profile;

  const customers = data.customers.map((c) => ({ ...fromCustomer(c), id: newId(c.id) }));
  const suppliers = data.suppliers.map((s) => ({ ...fromSupplier(s), id: newId(s.id) }));
  const products = data.products.map((p) => ({ ...fromProduct(p), id: newId(p.id) }));
  const invoices = data.invoices.map(withPayments).map((i) => ({
    number: i.id,
    customerId: known(i.customerId),
    customerName: i.customer,
    customerGstin: i.customerGstin,
    customerState: i.customerState,
    interState: Boolean(i.interState),
    date: i.date,
    dueDate: i.due || i.date,
    items: i.items.map((item, index) => ({
      line: index + 1,
      productId: known(item.productId),
      name: item.name,
      hsn: item.hsn,
      price: Number(item.price),
      gstRate: Number(item.gstRate ?? 0),
      quantity: Number(item.qty),
    })),
    payments: i.payments.map(({ date, amount, mode, reference }) => ({
      date,
      amount,
      mode,
      reference,
    })),
  }));

  return { business: { name: businessName, ...profile }, customers, suppliers, products, invoices };
};
