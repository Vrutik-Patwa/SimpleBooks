import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CubeIcon,
  DocumentPlusIcon,
  TruckIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline";
import SideBar from "../../Components/SideBar";
import User from "../../UI/User";
import { useTheme } from "../../context/themeContext";
import { muted, panel } from "./AppLayout";

const userName = "there"; // replace with the logged-in user's name

const actions = [
  {
    title: "Invoices",
    text: "Bill a customer",
    to: "/invoicing",
    icon: DocumentPlusIcon,
  },
  {
    title: "Customers",
    text: "See who owes you",
    to: "/customers",
    icon: UserPlusIcon,
  },
  {
    title: "Inventory",
    text: "Check your stock",
    to: "/inventory",
    icon: CubeIcon,
  },
  {
    title: "Suppliers",
    text: "See what you owe",
    to: "/suppliers",
    icon: TruckIcon,
  },
];

// Sample data: replace with your API
const tasks = [
  {
    id: 1,
    text: "Follow up with Rao Electricals",
    detail: "₹3,200 is overdue",
    to: "/invoicing",
  },
  { id: 2, text: "Reorder staplers", detail: "Out of stock", to: "/inventory" },
  {
    id: 3,
    text: "Reorder printer ink",
    detail: "Only 3 left",
    to: "/inventory",
  },
  {
    id: 4,
    text: "Pay Apex Paper Co.",
    detail: "You owe ₹12,500",
    to: "/suppliers",
  },
];
const activity = [
  ["Invoice INV-1043 created for Mehta Stores", "10 Dec"],
  ["Sharma Traders paid ₹12,000", "9 Dec"],
  ["Notebook stock updated to 140", "7 Dec"],
];

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const HomePage = () => {
  const { theme } = useTheme();
  const [done, setDone] = useState([]);

  const left = tasks.length - done.length;
  const toggle = (id) =>
    setDone((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <main className={`${theme} h-screen w-full flex relative`}>
      <SideBar />
      <div className="flex-1 min-w-0 overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-5xl px-6 py-8 space-y-8">
          <header className="flex items-start justify-between gap-4">
            <div>
              <p className={`text-sm ${muted}`}>{today}</p>
              <h1 className="mt-1 text-3xl font-bold font-spaceGrotesk">
                {greeting()}, {userName}
              </h1>
              <p className={`mt-1 ${muted}`} aria-live="polite">
                {left === 0
                  ? "You are all caught up."
                  : `${left} ${left === 1 ? "thing needs" : "things need"} your attention.`}
              </p>
            </div>
            <User />
          </header>

          <nav
            aria-label="Shortcuts"
            className="grid grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {actions.map(({ title, text, to, icon: Icon }) => (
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
                <h2 className="font-semibold">To do today</h2>
                <span className={`text-sm ${muted}`}>
                  {done.length} of {tasks.length} done
                </span>
              </div>
              <div className="my-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${(done.length / tasks.length) * 100}%` }}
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
                        Open
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className={`${panel} p-6 lg:col-span-2`}>
              <h2 className="font-semibold">Recent activity</h2>
              <ol className="mt-4 space-y-5 border-l border-slate-200 dark:border-slate-700">
                {activity.map(([text, date]) => (
                  <li key={text} className="relative pl-5 text-sm">
                    <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full bg-indigo-600" />
                    <p>{text}</p>
                    <p className={`text-xs ${muted}`}>{date}</p>
                  </li>
                ))}
              </ol>
              <Link
                to="/dashboard"
                className="mt-6 block rounded-lg bg-indigo-600 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Open dashboard
              </Link>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
};

export default HomePage;
