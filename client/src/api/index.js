import { request } from "./http";
import * as convert from "./convert";

const toRecord = {
  customers: convert.toCustomer,
  suppliers: convert.toSupplier,
  products: convert.toProduct,
  invoices: convert.toInvoice,
  staff: (member) => member,
};

const fromRecord = {
  customers: convert.fromCustomer,
  suppliers: convert.fromSupplier,
  products: convert.fromProduct,
  invoices: convert.fromImportedInvoice,
};

// Everything the app asks of the server. Records come and go in the shapes the pages use.
export const api = {
  me: () => request("GET", "/auth/me"),
  signIn: (email, password) => request("POST", "/auth/signin", { email, password }),
  signUp: (details) => request("POST", "/auth/signup", details),
  guest: (role) => request("POST", "/auth/guest", { role }),
  signOut: () => request("POST", "/auth/signout"),

  // Google, X and GitHub: which are set up, and finishing a first sign-in by naming the company
  providers: () => request("GET", "/auth/providers"),
  pendingExternal: () => request("GET", "/auth/external/pending"),
  completeExternal: (details) => request("POST", "/auth/external/complete", details),

  // "Forgot password?": an emailed link for choosing a new one
  forgotPassword: (email) => request("POST", "/auth/forgot-password", { email }),
  checkReset: (email, token) =>
    request("GET", `/auth/reset-password?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`),
  resetPassword: (details) => request("POST", "/auth/reset-password", details),

  // Invite links, for staff members to choose their own password
  checkInvite: (email, token) =>
    request("GET", `/auth/join?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`),
  join: (details) => request("POST", "/auth/join", details),
  // Gives back { member, inviteLink, emailed }
  addStaff: (member) => request("POST", "/staff", member),
  // send: true emails the new link to them too. Gives back { link, emailed }.
  newInvite: (id, send = false) => request("POST", `/staff/${id}/invite`, send ? { send } : undefined),
  removeStaff: (id) => request("DELETE", `/staff/${id}`),

  // Only admins see the team
  async loadAll(isAdmin) {
    const [business, customers, suppliers, products, invoices, staff] = await Promise.all([
      request("GET", "/business"),
      api.list("customers"),
      api.list("suppliers"),
      api.list("products"),
      api.list("invoices"),
      isAdmin ? api.list("staff") : [],
    ]);
    return {
      profile: convert.toProfile(business),
      subscription: convert.toSubscription(business),
      customers,
      suppliers,
      products,
      invoices,
      staff,
    };
  },

  // type: "customers", "suppliers", "products", "invoices" or "staff"
  async list(type) {
    return (await request("GET", `/${type}`)).map(toRecord[type]);
  },

  // type: "customers", "suppliers" or "products". A record with an id is changed, one without is added.
  async saveRecord(type, record) {
    const body = fromRecord[type](record);
    const saved = record.id
      ? await request("PUT", `/${type}/${record.id}`, body)
      : await request("POST", `/${type}`, body);
    return toRecord[type](saved);
  },

  removeRecord: (type, id) => request("DELETE", `/${type}/${id}`),

  async saveInvoice(invoice) {
    const body = convert.fromInvoice(invoice);
    const saved = invoice.serverId
      ? await request("PUT", `/invoices/${invoice.serverId}`, body)
      : await request("POST", "/invoices", body);
    return convert.toInvoice(saved);
  },

  removeInvoice: (invoice) => request("DELETE", `/invoices/${invoice.serverId}`),

  async addPayment(invoice, payment) {
    return convert.toInvoice(await request("POST", `/invoices/${invoice.serverId}/payments`, payment));
  },

  async removePayment(invoice, paymentId) {
    return convert.toInvoice(
      await request("DELETE", `/invoices/${invoice.serverId}/payments/${paymentId}`),
    );
  },

  async saveProfile(profile) {
    return convert.toProfile(await request("PUT", "/business", convert.fromProfile(profile)));
  },

  async setPlan({ plan, period }) {
    return convert.toSubscription(await request("PUT", "/business/plan", { plan, period }));
  },

  async subscription() {
    return convert.toSubscription(await request("GET", "/business"));
  },

  // Stripe's pages for the signed-in business: checkout to buy a plan, and billing to change or
  // cancel one. Each gives back { url }.
  checkout: (plan, period) => request("POST", "/billing/checkout", { plan, period }),
  billingPortal: () => request("POST", "/billing/portal"),

  setStaffRole: (id, role) => request("PUT", `/staff/${id}/role`, { role }),

  // type: "customers", "suppliers", "products" or "invoices"
  importRecords: (type, records) =>
    request("POST", `/import/${type}`, records.map(fromRecord[type])),

  // Gemini, through the server. history: the chat so far, as [{ from: "user" or "assistant", text }]
  ask: (question, history) => request("POST", "/assistant", { question, history }),
  insights: () => request("GET", "/insights"),

  backup: () => request("GET", "/backup"),
  restore: (backup) => request("POST", "/backup/restore", backup),
  resetDemo: () => request("POST", "/demo/reset"),
};
