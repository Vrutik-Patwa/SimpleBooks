import { useState } from "react";
import AddCustomerModal from "../pages/LoggedIn/AddCustomerModal";
import { FiPlus, FiSearch } from "react-icons/fi";
import User from "../UI/User";
import { formatCurrency } from "../utilities/formatCurrency";

// Sample data: replace with customers from your API
const sampleCustomers = [
  {
    id: 1,
    name: "John Doe",
    company: "Winston",
    purchases: 2,
    balance: 2200,
    phone: "+91 88899 90000",
  },
  {
    id: 2,
    name: "Priya Sharma",
    company: "Sharma Traders",
    purchases: 8,
    balance: 0,
    phone: "+91 90000 00002",
  },
  {
    id: 3,
    name: "Rahul Mehta",
    company: "Mehta Stores",
    purchases: 5,
    balance: 8500,
    phone: "+91 90000 00003",
  },
  {
    id: 4,
    name: "Anita Gupta",
    company: "Gupta & Sons",
    purchases: 11,
    balance: 0,
    phone: "+91 90000 00004",
  },
  {
    id: 5,
    name: "Vikram Rao",
    company: "Rao Electricals",
    purchases: 3,
    balance: 3200,
    phone: "+91 90000 00005",
  },
];

const avatarColors = [
  "bg-indigo-100 text-indigo-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-700",
  "bg-sky-100 text-sky-700",
];

const initials = (name) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);

const panel =
  "rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";
const muted = "text-slate-500 dark:text-slate-400";

const Content_Customers = () => {
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState(sampleCustomers);
  const [adding, setAdding] = useState(false);
  const addCustomer = (values) =>
    setCustomers((list) => [
      ...list,
      {
        ...values,
        id: Date.now(),
        purchases: 0,
        balance: Number(values.balance),
      },
    ]);
  const [onlyDue, setOnlyDue] = useState(false);

  const query = search.trim().toLowerCase();
  const visible = customers.filter(
    (c) =>
      (!onlyDue || c.balance > 0) &&
      [c.name, c.company, c.phone].some((v) => v.toLowerCase().includes(query)),
  );

  const due = customers.filter((c) => c.balance > 0);
  const stats = [
    ["Total customers", customers.length],
    ["Customers with dues", due.length],
    [
      "Amount outstanding",
      formatCurrency(due.reduce((sum, c) => sum + c.balance, 0)),
    ],
  ];

  return (
    <div className="flex-1 min-w-0 overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-spaceGrotesk">Customers</h1>
            <p className={`text-sm ${muted}`}>
              Track who buys from you and who still has to pay
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <FiPlus aria-hidden="true" /> Add customer
            </button>
            <User />
          </div>
        </header>

        <dl
          className={`${panel} grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800`}
        >
          {stats.map(([label, value]) => (
            <div key={label} className="px-6 py-4">
              <dt className={`text-sm ${muted}`}>{label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <section className={`${panel} overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
            <div className="flex rounded-lg bg-slate-100 p-1 text-sm dark:bg-slate-800">
              {[
                ["All", false],
                ["With dues", true],
              ].map(([label, value]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={onlyDue === value}
                  onClick={() => setOnlyDue(value)}
                  className={`rounded-md px-3 py-1.5 font-medium ${
                    onlyDue === value
                      ? "bg-white shadow-sm dark:bg-slate-700"
                      : muted
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="flex w-full sm:w-72 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 focus-within:border-indigo-500 dark:border-slate-700">
              <FiSearch aria-hidden="true" className={muted} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customers"
                aria-label="Search customers"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className={`text-left ${muted}`}>
                  <th className="px-6 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium text-right">
                    Purchases
                  </th>
                  <th className="px-6 py-3 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((c) => (
                  <tr
                    key={c.id}
                    className="border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-semibold ${avatarColors[c.id % avatarColors.length]}`}
                        >
                          {initials(c.name)}
                        </span>
                        <div>
                          <p className="font-medium">{c.name}</p>
                          <p className={`text-xs ${muted}`}>{c.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{c.company}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {c.purchases}
                    </td>
                    <td className="px-6 py-3 text-right tabular-nums">
                      {c.balance > 0 ? (
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {formatCurrency(c.balance)}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          Paid
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 && (
              <p className={`p-8 text-center ${muted}`}>No customers found</p>
            )}
          </div>
        </section>
      </div>
      {adding && (
        <AddCustomerModal
          onClose={() => setAdding(false)}
          onSave={addCustomer}
        />
      )}
    </div>
  );
};

export default Content_Customers;
