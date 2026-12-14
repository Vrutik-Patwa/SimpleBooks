import { useState } from "react";
import { Link } from "react-router-dom";
import SideBar from "../../Components/SideBar";
import User from "../../UI/User";
import { useTheme } from "../../context/themeContext";
import { formatCurrency } from "../../utilities/formatCurrency";
import { muted, panel } from "../../Components/AppLayout";
import { statusOf, useData } from "../../context/DataContext";
import Insights from "../../Components/Insights";
// Sample data: replace with your API
const months = [
  { month: "Jul", sales: 142000, expenses: 78000 },
  { month: "Aug", sales: 168000, expenses: 85000 },
  { month: "Sep", sales: 155000, expenses: 92000 },
  { month: "Oct", sales: 210000, expenses: 99000 },
  { month: "Nov", sales: 196000, expenses: 88000 },
  { month: "Dec", sales: 240000, expenses: 91200 },
];
const DashboardPage = () => {
  const { theme } = useTheme();
  const [range, setRange] = useState(6);
  const [selected, setSelected] = useState("Dec");
  const { products, invoices, save, setPaid, isAdmin } = useData();
  // Keeps invoices you just marked paid on screen, so you can undo
  const [justPaid, setJustPaid] = useState([]);

  const shown = months.slice(-range);
  const active =
    shown.find((m) => m.month === selected) ?? shown[shown.length - 1];
  const max = Math.max(...shown.map((m) => m.sales));
  const profit = active.sales - active.expenses;

  const list = invoices.filter((i) => !i.paid || justPaid.includes(i.id));
  const total = list.reduce((sum, i) => sum + i.amount, 0);
  const collected = list
    .filter((i) => i.paid)
    .reduce((sum, i) => sum + i.amount, 0);
  const togglePaid = (invoice) => {
    setJustPaid((ids) =>
      ids.includes(invoice.id) ? ids : [...ids, invoice.id],
    );
    setPaid(invoice.id, !invoice.paid);
  };

  return (
    <main className={`${theme} h-screen w-full flex relative`}>
      <SideBar />
      <div className="flex-1 min-w-0 overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 md:pt-8 pb-8 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-bold font-spaceGrotesk">Dashboard</h1>
            <div className="flex items-center gap-4">
              <Link
                to="/invoicing"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Go to invoices
              </Link>
              <User />
            </div>
          </header>

          {/* Click a month to update the numbers */}
          <section className="grid lg:grid-cols-5 gap-8 rounded-3xl bg-indigo-950 p-6 sm:p-8 text-white">
            <div
              className="lg:col-span-2 flex flex-col justify-between gap-6"
              aria-live="polite"
            >
              <div>
                <p className="text-indigo-200">In {active.month} you kept</p>
                <p className="mt-1 text-5xl font-bold font-spaceGrotesk tabular-nums">
                  {formatCurrency(profit)}
                </p>
                <p className="mt-2 text-sm text-indigo-200">
                  That is {Math.round((profit / active.sales) * 100)} paise of
                  every rupee you sold.
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/10 p-3">
                  <dt className="text-xs text-indigo-200">Sales</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    {formatCurrency(active.sales)}
                  </dd>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <dt className="text-xs text-indigo-200">Expenses</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    {formatCurrency(active.expenses)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-3 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-indigo-200">
                  Sample history. Bar height is sales.{" "}
                  <span className="text-emerald-300">Green is profit.</span>
                </p>
                <div className="flex rounded-lg bg-white/10 p-1 text-xs">
                  {[3, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={range === n}
                      onClick={() => setRange(n)}
                      className={`rounded-md px-3 py-1 font-medium ${range === n ? "bg-white text-indigo-950" : ""}`}
                    >
                      {n} months
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-1 gap-3">
                {shown.map((m) => (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => setSelected(m.month)}
                    aria-pressed={active.month === m.month}
                    aria-label={`Show ${m.month}`}
                    className={`group flex flex-1 flex-col items-center gap-2 rounded-xl p-2 transition-colors ${
                      active.month === m.month
                        ? "bg-white/15"
                        : "hover:bg-white/5"
                    }`}
                  >
                    <span className="flex h-44 w-full items-end justify-center">
                      <span
                        className="flex w-full max-w-10 flex-col overflow-hidden rounded-t-lg transition-all duration-300"
                        style={{ height: `${(m.sales / max) * 100}%` }}
                      >
                        <span
                          className="bg-emerald-400"
                          style={{ flexGrow: m.sales - m.expenses }}
                        />
                        <span
                          className="bg-indigo-400/60"
                          style={{ flexGrow: m.expenses }}
                        />
                      </span>
                    </span>
                    <span className="text-xs">{m.month}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <Insights />

          <div className="grid lg:grid-cols-2 gap-6">
            <section className={`${panel} p-6`}>
              <h2 className="font-semibold">Money to collect</h2>
              <p className={`text-sm ${muted}`}>
                {formatCurrency(total - collected)} left of{" "}
                {formatCurrency(total)}
              </p>
              <div className="my-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${total ? (collected / total) * 100 : 0}%` }}
                />
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {list.map((i) => {
                  const done = i.paid;
                  const late = statusOf(i) === "Overdue";
                  return (
                    <li
                      key={i.id}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className={done ? "opacity-50" : ""}>
                        <p
                          className={`font-medium ${done ? "line-through" : ""}`}
                        >
                          {i.customer}
                        </p>
                        <p
                          className={`text-xs ${late ? "text-rose-600 dark:text-rose-400" : muted}`}
                        >
                          {done
                            ? "Paid"
                            : `${late ? "Overdue since" : "Due"} ${new Date(i.due).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        {formatCurrency(i.amount)}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => togglePaid(i)}
                            className="w-24 rounded-lg border border-slate-200 py-1.5 text-xs font-medium hover:border-emerald-500 dark:border-slate-700"
                          >
                            {done ? "Undo" : "Mark paid"}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {list.length === 0 && (
                <p className={`text-sm ${muted}`}>Nothing to collect</p>
              )}
            </section>

            <section className={`${panel} p-6`}>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Your shelf</h2>
                <Link
                  to="/inventory"
                  className="text-sm font-medium text-indigo-600 dark:text-indigo-400"
                >
                  View all
                </Link>
              </div>
              <ul className="mt-3 space-y-4">
                {products.map((p) => {
                  const low = p.stock <= p.min;
                  return (
                    <li key={p.id} className="text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium">{p.name}</p>
                        <div className="flex items-center gap-3">
                          <span
                            className={`tabular-nums ${low ? "text-amber-700 dark:text-amber-400" : muted}`}
                          >
                            {p.stock} in stock
                          </span>
                          {isAdmin && (
                            <button
                              type="button"
                              aria-label={`Add 10 ${p.name}`}
                              onClick={() =>
                                save("products", {
                                  id: p.id,
                                  stock: p.stock + 10,
                                })
                              }
                              className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium hover:border-indigo-500 dark:border-slate-700"
                            >
                              +10
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full transition-all duration-500 ${low ? "bg-amber-500" : "bg-indigo-500"}`}
                          style={{
                            width: `${Math.min(100, (p.stock / (p.min * 3)) * 100)}%`,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
};

export default DashboardPage;
