import { useState } from "react";
import { Link } from "react-router-dom";
import User from "../../UI/User";
import { useTheme } from "../../context/themeContext";
import { t } from "../../i18n";
import { formatCurrency } from "../../utilities/formatCurrency";
import { formatDate } from "../../utilities/formatDate";
import { muted, panel } from "../../Components/AppLayout";
import { statusOf, useData } from "../../context/DataContext";
import Insights from "../../Components/Insights";
import Modal from "../../Components/Modal";
import PaymentForm from "../../Components/PaymentForm";
import { balanceOf, paidOf } from "../../utilities/payments";

const sum = (invoices, amountOf = (i) => i.amount) =>
  invoices.reduce((total, i) => total + amountOf(i), 0);

// The last six months up to this one, oldest first, totalled from invoice dates
const lastMonths = (invoices) => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key = date.toLocaleDateString("en-CA").slice(0, 7); // YYYY-MM
    const billed = invoices.filter((inv) => inv.date.startsWith(key));
    return {
      key,
      month: formatDate(date, { month: "short" }),
      billed: sum(billed),
      paid: sum(billed, paidOf),
    };
  });
};

const DashboardPage = () => {
  const { theme } = useTheme();
  const [range, setRange] = useState(6);
  const [selected, setSelected] = useState(null);
  const { products, invoices, save, isAdmin } = useData();
  const [paying, setPaying] = useState(null);
  // Invoices paid off here stay on screen, so the progress bar shows what you collected
  const [justPaid, setJustPaid] = useState([]);

  const shown = lastMonths(invoices).slice(-range);
  const active = shown.find((m) => m.key === selected) ?? shown[shown.length - 1];
  const max = Math.max(1, ...shown.map((m) => m.billed));
  const due = active.billed - active.paid;

  const list = invoices.filter((i) => balanceOf(i) > 0 || justPaid.includes(i.id));
  const total = sum(list);
  const collected = sum(list, paidOf);
  const payingInvoice = invoices.find((i) => i.id === paying);

  return (
    <main className={`${theme} relative flex min-w-0 flex-1`}>
      <div className="flex-1 min-w-0 overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 md:pt-8 pb-8 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-bold font-spaceGrotesk">{t("Dashboard")}</h1>
            <div className="flex items-center gap-4">
              <Link
                to="/invoicing"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {t("Go to invoices")}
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
                <p className="text-indigo-200">
                  {t("In {month} you billed", { month: active.month })}
                </p>
                <p className="mt-1 text-4xl sm:text-5xl font-bold font-spaceGrotesk tabular-nums">
                  {formatCurrency(active.billed)}
                </p>
                <p className="mt-2 text-sm text-indigo-200">
                  {active.billed === 0
                    ? t("No invoices this month.")
                    : due === 0
                      ? t("All of it is paid.")
                      : t("{amount} of it is still to collect.", {
                          amount: formatCurrency(due),
                        })}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/10 p-3">
                  <dt className="text-xs text-indigo-200">{t("Paid")}</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    {formatCurrency(active.paid)}
                  </dd>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <dt className="text-xs text-indigo-200">{t("Still due")}</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    {formatCurrency(due)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-3 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-indigo-200">
                  {t("From your invoices. Bar height is what you billed.")}{" "}
                  <span className="text-emerald-300">{t("Green is paid.")}</span>
                </p>
                <div className="flex rounded-lg bg-white/10 p-1 text-xs">
                  {[3, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={range === n}
                      onClick={() => setRange(n)}
                      className={`whitespace-nowrap rounded-md px-3 py-1 font-medium ${range === n ? "bg-white text-indigo-950" : ""}`}
                    >
                      {t("{count} months", { count: n })}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-1 gap-1.5 sm:gap-3">
                {shown.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setSelected(m.key)}
                    aria-pressed={active.key === m.key}
                    aria-label={t("Show {month}", { month: m.month })}
                    className={`group flex flex-1 flex-col items-center gap-2 rounded-xl px-1 py-2 sm:p-2 transition-colors ${
                      active.key === m.key ? "bg-white/15" : "hover:bg-white/5"
                    }`}
                  >
                    <span className="flex h-44 w-full items-end justify-center">
                      {/* Months with no invoices keep a faint stub */}
                      <span
                        className="flex w-full max-w-10 flex-col overflow-hidden rounded-t-lg bg-white/10 transition-all duration-300"
                        style={{
                          height: `${Math.max(2, (m.billed / max) * 100)}%`,
                        }}
                      >
                        <span
                          className="bg-indigo-400/60"
                          style={{ flexGrow: m.billed - m.paid }}
                        />
                        <span
                          className="bg-emerald-400"
                          style={{ flexGrow: m.paid }}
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
              <h2 className="font-semibold">{t("Money to collect")}</h2>
              <p className={`text-sm ${muted}`}>
                {t("{left} left of {total}", {
                  left: formatCurrency(total - collected),
                  total: formatCurrency(total),
                })}
              </p>
              <div className="my-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${total ? (collected / total) * 100 : 0}%` }}
                />
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {list.map((i) => {
                  const left = balanceOf(i);
                  const done = left === 0;
                  const late = statusOf(i) === "Overdue";
                  const date = formatDate(i.due, { day: "numeric", month: "short" });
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
                            ? t("Paid")
                            : late
                              ? t("Overdue since {date}", { date })
                              : t("Due {date}", { date })}
                          {!done &&
                            paidOf(i) > 0 &&
                            ` · ${t("{amount} paid", { amount: formatCurrency(paidOf(i)) })}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        {formatCurrency(done ? i.amount : left)}
                        {isAdmin && !done && (
                          <button
                            type="button"
                            onClick={() => setPaying(i.id)}
                            aria-label={t("Record payment from {customer} for {id}", {
                              customer: i.customer,
                              id: i.id,
                            })}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:border-emerald-500 dark:border-slate-700"
                          >
                            {t("Record payment")}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {list.length === 0 && (
                <p className={`text-sm ${muted}`}>{t("Nothing to collect")}</p>
              )}
              {payingInvoice && (
                <Modal
                  title={t("Payment from {customer}", {
                    customer: payingInvoice.customer,
                  })}
                  onClose={() => setPaying(null)}
                >
                  <PaymentForm
                    invoice={payingInvoice}
                    onDone={() => {
                      setJustPaid((ids) => [...ids, payingInvoice.id]);
                      setPaying(null);
                    }}
                    onCancel={() => setPaying(null)}
                  />
                </Modal>
              )}
            </section>

            <section className={`${panel} p-6`}>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{t("Your shelf")}</h2>
                <Link
                  to="/inventory"
                  className="text-sm font-medium text-indigo-600 dark:text-indigo-400"
                >
                  {t("View all")}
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
                            {t("{count} in stock", { count: p.stock })}
                          </span>
                          {isAdmin && (
                            <button
                              type="button"
                              aria-label={t("Add 10 {name}", { name: p.name })}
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
