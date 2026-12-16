import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api";
import { fromOldData } from "../api/convert";
import { t } from "../i18n";
import { balanceOf, paidOf } from "../utilities/payments";
import { useSession } from "./SessionContext";

// Where SimpleBooks kept everything before it had a server
const BROWSER_DATA_KEY = "simplebooks-data-v1";

export const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

export const statusOf = (invoice) => {
  if (balanceOf(invoice) === 0) return "Paid";
  if (invoice.due < today()) return "Overdue";
  return paidOf(invoice) > 0 ? "Part paid" : "Pending";
};

const empty = {
  profile: { businessName: "", address: "", phone: "", email: "", gstin: "", state: "", upiId: "" },
  subscription: { plan: "free" },
  staff: [],
  customers: [],
  suppliers: [],
  products: [],
  invoices: [],
};

const savedInBrowser = () => {
  try {
    return JSON.parse(localStorage.getItem(BROWSER_DATA_KEY));
  } catch {
    return null;
  }
};

// Swaps in a saved record, or adds it at the end
const withRecord = (list, record) =>
  list.some((r) => r.id === record.id)
    ? list.map((r) => (r.id === record.id ? record : r))
    : [...list, record];

const DataContext = createContext(null);

// The signed-in business's data, from the server. Every change is made on the server first,
// and what comes back replaces what's on screen. The server checks who may do what.
export const DataProvider = ({ children }) => {
  const { user, expire } = useSession();
  const [data, setData] = useState(empty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [browserData, setBrowserData] = useState(savedInBrowser);
  const isAdmin = user?.role === "admin";

  // Back to signing in when the session is over, and otherwise the server's reason
  const fail = useCallback(
    (problem) => {
      if (problem.status === 401) expire();
      else setError(problem.message || t("That didn't save. Reload the page and try again."));
    },
    [expire],
  );

  useEffect(() => {
    setData(empty);
    setError("");
    if (!user) return undefined;
    let current = true;
    setLoading(true);
    api
      .loadAll(user.role === "admin")
      .then((loaded) => current && setData(loaded))
      .catch((problem) => current && fail(problem))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [user, fail]);

  // change() returns an update for the data on screen. True when it worked.
  const run = async (change) => {
    try {
      setData(await change());
      setError("");
      return true;
    } catch (problem) {
      fail(problem);
      return false;
    }
  };

  const reloadAll = async () => {
    const loaded = await api.loadAll(isAdmin);
    return () => loaded;
  };

  // type: "customers", "suppliers" or "products". Changes can be just some fields of a record.
  const save = (type, changes) =>
    run(async () => {
      const existing = data[type].find((r) => r.id === changes.id);
      const saved = await api.saveRecord(type, { ...existing, ...changes });
      return (d) => ({ ...d, [type]: withRecord(d[type], saved) });
    });

  // Invoices that pointed at a deleted customer or product change too, so they come back
  const remove = (type, id) =>
    run(async () => {
      await api.removeRecord(type, id);
      const invoices = type === "suppliers" ? null : await api.list("invoices");
      return (d) => ({
        ...d,
        [type]: d[type].filter((r) => r.id !== id),
        ...(invoices && { invoices }),
      });
    });

  // Stock changes with every invoice, so the products come back with it
  const saveInvoice = (invoice) =>
    run(async () => {
      const existing = data.invoices.find((i) => i.id === invoice.id);
      const saved = await api.saveInvoice({ ...invoice, serverId: existing?.serverId });
      const products = await api.list("products");
      return (d) => ({
        ...d,
        products,
        invoices: existing ? withRecord(d.invoices, saved) : [saved, ...d.invoices],
      });
    });

  const removeInvoice = (id) =>
    run(async () => {
      await api.removeInvoice(data.invoices.find((i) => i.id === id));
      const products = await api.list("products");
      return (d) => ({ ...d, products, invoices: d.invoices.filter((i) => i.id !== id) });
    });

  const changeInvoice = (id, change) =>
    run(async () => {
      const updated = await change(data.invoices.find((i) => i.id === id));
      return (d) => ({ ...d, invoices: withRecord(d.invoices, updated) });
    });

  // payment: { date, amount, mode, reference }
  const addPayment = (invoiceId, payment) =>
    changeInvoice(invoiceId, (invoice) => api.addPayment(invoice, payment));

  const removePayment = (invoiceId, paymentId) =>
    changeInvoice(invoiceId, (invoice) => api.removePayment(invoice, paymentId));

  const saveProfile = (profile) =>
    run(async () => {
      const saved = await api.saveProfile(profile);
      return (d) => ({ ...d, profile: saved });
    });

  const setSubscription = (subscription) =>
    run(async () => {
      const saved = await api.setPlan(subscription);
      return (d) => ({ ...d, subscription: saved });
    });

  // After paying on Stripe, the plan changes once Stripe tells the server. Problems are thrown.
  const refreshSubscription = useCallback(async () => {
    const subscription = await api.subscription();
    setData((d) => ({ ...d, subscription }));
    return subscription;
  }, []);

  const setStaffRole = (id, role) =>
    run(async () => {
      await api.setStaffRole(id, role);
      const staff = await api.list("staff");
      return (d) => ({ ...d, staff });
    });

  // member: { name, email, role, password }. Gives back { member, inviteLink, emailed }: without a
  // password, the link to share, and whether the server emailed it too. Problems are thrown, so the
  // form can show them next to the fields.
  const addStaff = async (member) => {
    const added = await api.addStaff(member);
    const staff = await api.list("staff");
    setData((d) => ({ ...d, staff }));
    return added;
  };

  const removeStaff = (id) =>
    run(async () => {
      await api.removeStaff(id);
      return (d) => ({ ...d, staff: d.staff.filter((m) => m.id !== id) });
    });

  // For CSV imports, after the app has shown what the file would change
  const importRecords = (type, records) =>
    run(async () => {
      await api.importRecords(type, records);
      const list = await api.list(type);
      return (d) => ({ ...d, [type]: list });
    });

  // A backup downloaded from the server, or one from before SimpleBooks had a server
  const restore = (backup) =>
    run(async () => {
      await api.restore(backup.profile ? fromOldData(backup) : backup);
      return reloadAll();
    });

  // Only a guest's copy of the sample shop can be reset
  const resetDemo = () =>
    run(async () => {
      await api.resetDemo();
      return reloadAll();
    });

  // Moves what was saved in this browser before SimpleBooks had a server into the account
  const uploadBrowserData = async () => {
    const uploaded = await restore(browserData);
    if (uploaded) {
      localStorage.removeItem(BROWSER_DATA_KEY);
      setBrowserData(null);
    }
    return uploaded;
  };

  const value = {
    ...data,
    loading,
    error,
    save,
    remove,
    saveInvoice,
    removeInvoice,
    addPayment,
    removePayment,
    saveProfile,
    setSubscription,
    refreshSubscription,
    setStaffRole,
    addStaff,
    newInviteLink: api.newInvite,
    removeStaff,
    importRecords,
    getBackup: api.backup,
    restore,
    resetDemo,
    browserData,
    uploadBrowserData,
    role: user?.role,
    isAdmin,
    isGuest: Boolean(user?.guest),
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => useContext(DataContext);
