import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CubeIcon,
  DocumentPlusIcon,
  TruckIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline";
import User from "../../UI/User";
import { useTheme } from "../../context/themeContext";
import { muted, panel } from "../../Components/AppLayout";
import { statusOf, useData } from "../../context/DataContext";
import { t } from "../../i18n";
import { formatCurrency } from "../../utilities/formatCurrency";
import { formatDate } from "../../utilities/formatDate";
import { balanceOf } from "../../utilities/payments";
import { useSession } from "../../context/SessionContext";

const shortcuts = () => [
  {
    title: t("Invoices"),
    text: t("Bill a customer"),
    to: "/invoicing",
    icon: DocumentPlusIcon,
  },
  {
    title: t("Customers"),
    text: t("See who owes you"),
    to: "/customers",
    icon: UserPlusIcon,
  },
  {
    title: t("Inventory"),
    text: t("Check your stock"),
    to: "/inventory",
    icon: CubeIcon,
  },
  {
    title: t("Suppliers"),
    text: t("See what you owe"),
    to: "/suppliers",
    icon: TruckIcon,
  },
];

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return t("Good morning");
  if (hour < 17) return t("Good afternoon");
  return t("Good evening");
};

const HomePage = () => {
  const { theme } = useTheme();
  const [done, setDone] = useState([]);
  const { invoices, products, suppliers } = useData();
  const { user } = useSession();
  const firstName = (user?.name ?? "").split(" ")[0];

  // Built from your data
  const tasks = [
    ...invoices
      .filter((i) => statusOf(i) === "Overdue")
      .map((i) => ({
        id: i.id,
        text: t("Follow up with {name}", { name: i.customer }),
        detail: t("{amount} is overdue", { amount: formatCurrency(balanceOf(i)) }),
        to: "/invoicing",
      })),
    ...products
      .filter((p) => p.stock <= p.min)
      .map((p) => ({
        id: p.id,
        text: t("Reorder {name}", { name: p.name }),
        detail:
          p.stock > 0 ? t("Only {count} left", { count: p.stock }) : t("Out of stock"),
        to: "/inventory",
      })),
    ...suppliers
      .filter((s) => s.payable > 0)
      .map((s) => ({
        id: s.id,
        text: t("Pay {name}", { name: s.name }),
        detail: t("You owe {amount}", { amount: formatCurrency(s.payable) }),
        to: "/suppliers",
      })),
  ];
  const activity = [
    ...invoices.map((i) => ({
      key: i.id,
      date: i.date,
      text: t("Invoice {id} for {customer}, {amount}", {
        id: i.id,
        customer: i.customer,
        amount: formatCurrency(i.amount),
      }),
    })),
    ...invoices.flatMap((i) =>
      i.payments.map((p) => ({
        key: `${i.id}-${p.id}`,
        date: p.date,
        text: t("Payment from {customer}, {amount} ({mode})", {
          customer: i.customer,
          amount: formatCurrency(p.amount),
          mode: t(p.mode),
        }),
      })),
    ),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);

  const doneCount = tasks.filter((task) => done.includes(task.id)).length;
  const left = tasks.length - doneCount;
  const toggle = (id) =>
    setDone((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  const today = formatDate(new Date(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <main className={`${theme} relative flex min-w-0 flex-1`}>
      <div className="flex-1 min-w-0 overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-16 md:pt-8 pb-8 space-y-8">
          <header className="flex items-start justify-between gap-4">
            <div>
              <p className={`text-sm ${muted}`}>{today}</p>
              <h1 className="mt-1 text-3xl font-bold font-spaceGrotesk">
                {greeting()}, {firstName}
              </h1>
              <p className={`mt-1 ${muted}`} aria-live="polite">
                {left === 0
                  ? t("You are all caught up.")
                  : left === 1
                    ? t("1 thing needs your attention.")
                    : t("{count} things need your attention.", { count: left })}
              </p>
            </div>
            <User />
          </header>

          <nav
            aria-label={t("Shortcuts")}
            className="grid grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {shortcuts().map(({ title, text, to, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`${panel} group p-5 transition hover:-translate-y-1 hover:border-indigo-500 hover:shadow-lg`}
              >
                <span className="grid size-11 place-items-center rounded-xl bg-indigo-100 text-indigo-700 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950 dark:text-indigo-300">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <p className="mt-4 font-semibold">{title}</p>
                <p className={`text-sm ${muted}`}>{text}</p>
              </Link>
            ))}
          </nav>

          <div className="grid lg:grid-cols-5 gap-6">
            <section className={`${panel} p-6 lg:col-span-3`}>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{t("To do today")}</h2>
                <span className={`text-sm ${muted}`}>
                  {t("{done} of {total} done", { done: doneCount, total: tasks.length })}
                </span>
              </div>
              <div className="my-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{
                    width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {tasks.map((task) => {
                  const checked = done.includes(task.id);
                  return (
                    <li
                      key={task.id}
                      className="flex items-center gap-3 py-3 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(task.id)}
                        aria-label={task.text}
                        className="size-5 shrink-0 accent-emerald-600"
                      />
                      <div
                        className={`flex-1 ${checked ? "opacity-50 line-through" : ""}`}
                      >
                        <p className="font-medium">{task.text}</p>
                        <p className={`text-xs ${muted}`}>{task.detail}</p>
                      </div>
                      <Link
                        to={task.to}
                        className="font-medium text-indigo-600 dark:text-indigo-400"
                      >
                        {t("Open")}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className={`${panel} p-6 lg:col-span-2`}>
              <h2 className="font-semibold">{t("Recent activity")}</h2>
              <ol className="mt-4 space-y-5 border-l border-slate-200 dark:border-slate-700">
                {activity.map(({ key, date, text }) => (
                  <li key={key} className="relative pl-5 text-sm">
                    <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full bg-indigo-600" />
                    <p>{text}</p>
                    <p className={`text-xs ${muted}`}>
                      {formatDate(date, { day: "numeric", month: "short" })}
                    </p>
                  </li>
                ))}
              </ol>
              <Link
                to="/dashboard"
                className="mt-6 block rounded-lg bg-indigo-600 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {t("Open dashboard")}
              </Link>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
};

export default HomePage;
