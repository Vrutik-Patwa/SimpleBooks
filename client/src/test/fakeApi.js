import { ApiError } from "../api/http";
import { gstTotals } from "../utilities/gst";
import { sampleShop } from "./sampleShop";

// Stands in for the server in the UI tests, with the sample shop in memory. The server's own
// tests cover its rules. These cover what the app does with its answers.

let accounts;
let user;
let shop;
let gemini;
let stripe;
let lastId = 0;

export const reset = () => {
  accounts = [];
  user = null;
  shop = sampleShop();
  gemini = null;
  stripe = { opened: [], paid: null };
};
reset();

// How paid plans are had: "stripe", "demo" or "off", as the server says
export const billingIs = (billing) => {
  shop.subscription = { ...shop.subscription, billing };
};

// The Stripe pages the app went to, such as { page: "checkout", plan: "pro", period: "monthly" }
export const stripeOpened = () => copy(stripe.opened);

// Stripe tells the server about a payment, which the app sees the next time it asks
export const stripeConfirms = (plan, period) => {
  stripe.paid = { plan, period, since: today(), via: "stripe" };
};

// What the server says for Gemini: { text, insights } to answer, or { status } to fail. Until
// this is called, AI answers aren't set up, as on a server without a Gemini key.
export const geminiSays = (reply) => {
  gemini = reply;
};

const fromGemini = () => {
  if (!gemini) throw new ApiError("AI answers aren't set up on this server.", 503);
  if (gemini.status) throw new ApiError("Today's AI answers are used up.", gemini.status);
  return gemini;
};

// What the Guest user and Guest admin buttons do. With guest: false, the same person in a
// company of their own, which can send emails.
export const signInAs = (role, { guest = true } = {}) => {
  user = {
    id: `guest-${role}`,
    name: role === "admin" ? "Guest Admin" : "Guest User",
    email: `guest-${role}@simplebooks.invalid`,
    role,
    guest,
    business: { id: "sample", name: shop.profile.businessName },
  };
};

export const signOut = () => {
  user = null;
};

const copy = (value) => structuredClone(value);
const newId = () => `id-${++lastId}`;
const today = () => new Date().toLocaleDateString("en-CA");

// "priya.nair@shop.in" becomes "Priya Nair", as on the server
const nameFromEmail = (email) =>
  email
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

const withRecord = (list, record) =>
  list.some((r) => r.id === record.id)
    ? list.map((r) => (r.id === record.id ? record : r))
    : [...list, record];

// direction: -1 takes items out of stock, +1 puts them back
const moveStock = (products, items, direction) =>
  products.map((p) => {
    const qty = items
      .filter((i) => i.productId === p.id)
      .reduce((sum, i) => sum + Number(i.qty), 0);
    return qty ? { ...p, stock: p.stock + direction * qty } : p;
  });

const nextNumber = (invoices) =>
  `INV-${Math.max(1000, ...invoices.map((i) => Number(/^INV-(\d+)$/.exec(i.id)?.[1] ?? 0))) + 1}`;

const saved = (invoice) => shop.invoices.find((i) => i.id === invoice.id);

// The one token the stand-in accepts
const inviteLink = (member) => `/join?email=${encodeURIComponent(member.email)}&token=valid-token`;

const invited = (email, token) => {
  const member = shop.staff.find((m) => m.email === email && !m.joined);
  if (!member || token !== "valid-token") {
    throw new ApiError("This invite link has expired or was already used. Ask your admin for a new one.", 400);
  }
  return member;
};

// The one token the stand-in accepts in reset links
const resetFor = (email, token) => {
  const account = accounts.find((a) => a.email === email);
  if (!account || token !== "valid-reset") {
    throw new ApiError("This link has expired or was already used. Ask for a new one.", 400);
  }
  return account;
};

const keep = (invoice) => {
  shop.invoices = withRecord(shop.invoices, invoice);
  return copy(invoice);
};

export const api = {
  async me() {
    if (!user) throw new ApiError("Not signed in", 401);
    return copy(user);
  },

  async signIn(email, password) {
    const account = accounts.find((a) => a.email === email.trim().toLowerCase());
    if (account?.password !== password) throw new ApiError("Wrong email or password", 401);
    user = account.user;
    return copy(user);
  },

  async signUp({ email, password }) {
    const address = email.trim().toLowerCase();
    if (accounts.some((a) => a.email === address)) {
      const message = "An account with this email already exists. Sign in instead.";
      throw new ApiError(message, 400, { email: message });
    }
    const name = nameFromEmail(address);
    user = { id: address, name, email: address, role: "admin", guest: false, business: { id: address, name } };
    accounts.push({ email: address, password, user });
    return copy(user);
  },

  async guest(role) {
    signInAs(role);
    return copy(user);
  },

  async signOut() {
    signOut();
    return null;
  },

  // No provider is set up, as on a server without their app keys
  async providers() {
    return [];
  },

  async pendingExternal() {
    throw new ApiError("Not found", 404);
  },

  async completeExternal() {
    throw new ApiError("That sign-in took too long. Start again from the sign-in page.", 400);
  },

  // The same answer whether or not the email has an account, as on the server
  async forgotPassword() {
    return null;
  },

  async checkReset(email, token) {
    const account = resetFor(email, token);
    return { name: account.user.name, email };
  },

  async resetPassword({ email, token, password }) {
    const account = resetFor(email, token);
    account.password = password;
    user = account.user;
    return copy(user);
  },

  async checkInvite(email, token) {
    const member = invited(email, token);
    return { name: member.name, email, businessName: shop.profile.businessName };
  },

  async join({ email, token }) {
    const member = invited(email, token);
    shop.staff = shop.staff.map((m) => (m.id === member.id ? { ...m, joined: true } : m));
    user = { ...member, guest: false, business: { id: "sample", name: shop.profile.businessName } };
    return copy(user);
  },

  async addStaff({ name, email, role, password }) {
    const address = email.trim().toLowerCase();
    if (shop.staff.some((m) => m.email === address)) {
      const message = "This email already has a SimpleBooks account";
      throw new ApiError(message, 400, { email: message });
    }
    const member = { id: newId(), name: name.trim(), email: address, role, joined: Boolean(password) };
    shop.staff = [...shop.staff, member];
    return {
      member: copy(member),
      inviteLink: password ? null : inviteLink(member),
      emailed: !password && !user.guest,
    };
  },

  async newInvite(id, send = false) {
    return { link: inviteLink(shop.staff.find((m) => m.id === id)), emailed: send && !user.guest };
  },

  async removeStaff(id) {
    shop.staff = shop.staff.filter((m) => m.id !== id);
    return null;
  },

  async loadAll(isAdmin) {
    return copy({ ...shop, staff: isAdmin ? shop.staff : [] });
  },

  async list(type) {
    return copy(shop[type]);
  },

  async saveRecord(type, record) {
    const kept = { ...record, id: record.id ?? newId() };
    shop[type] = withRecord(shop[type], kept);
    return copy(kept);
  },

  async removeRecord(type, id) {
    shop[type] = shop[type].filter((r) => r.id !== id);
    return null;
  },

  async saveInvoice(invoice) {
    const old = invoice.serverId ? saved(invoice) : null;
    shop.products = moveStock(old ? moveStock(shop.products, old.items, 1) : shop.products, invoice.items, -1);
    const id = old?.id ?? nextNumber(shop.invoices);
    return keep({
      ...old,
      ...invoice,
      id,
      serverId: id,
      date: old?.date ?? today(),
      payments: old?.payments ?? [],
      amount: gstTotals(invoice.items, invoice.interState).total,
    });
  },

  async removeInvoice(invoice) {
    shop.products = moveStock(shop.products, saved(invoice).items, 1);
    shop.invoices = shop.invoices.filter((i) => i.id !== invoice.id);
    return null;
  },

  async addPayment(invoice, payment) {
    const current = saved(invoice);
    return keep({ ...current, payments: [...current.payments, { ...payment, id: newId() }] });
  },

  async removePayment(invoice, paymentId) {
    const current = saved(invoice);
    return keep({ ...current, payments: current.payments.filter((p) => p.id !== paymentId) });
  },

  async saveProfile(profile) {
    shop.profile = copy(profile);
    return copy(profile);
  },

  async setPlan({ plan, period }) {
    const { billing } = shop.subscription;
    shop.subscription =
      plan === "free" ? { plan, billing } : { plan, period, since: today(), via: "demo", billing };
    return copy(shop.subscription);
  },

  async subscription() {
    if (stripe.paid) shop.subscription = { ...stripe.paid, billing: shop.subscription.billing };
    return copy(shop.subscription);
  },

  async checkout(plan, period) {
    stripe.opened.push({ page: "checkout", plan, period });
    return { url: "https://checkout.stripe.com/c/pay/cs_test" };
  },

  async billingPortal() {
    stripe.opened.push({ page: "billing" });
    return { url: "https://billing.stripe.com/p/session/test" };
  },

  async setStaffRole(id, role) {
    shop.staff = shop.staff.map((m) => (m.id === id ? { ...m, role } : m));
    return null;
  },

  async importRecords(type, records) {
    records.forEach((r) => {
      shop[type] = withRecord(shop[type], { ...r, id: r.id ?? newId() });
    });
    return null;
  },

  async ask() {
    return { text: fromGemini().text };
  },

  async insights() {
    return { insights: copy(fromGemini().insights) };
  },

  async backup() {
    return copy(shop);
  },

  async restore() {
    return null;
  },

  async resetDemo() {
    shop = sampleShop();
    return null;
  },
};
