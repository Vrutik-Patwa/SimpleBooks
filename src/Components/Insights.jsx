import { useState } from "react";
import { useData } from "../context/DataContext";
import { analyse } from "../utilities/insights";

const tones = {
  good: "border-emerald-500",
  warn: "border-amber-500",
  bad: "border-rose-500",
};

const Insights = () => {
  const data = useData();
  const [insights, setInsights] = useState(null);
  const [status, setStatus] = useState("idle"); // idle, loading or error

  const run = async () => {
    setStatus("loading");
    try {
      setInsights(await analyse(data));
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  };

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Business insights</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            What needs your attention, from your invoices and stock
          </p>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={status === "loading"}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {status === "loading"
            ? "Analysing..."
            : insights
              ? "Refresh"
              : "Analyse"}
        </button>
      </div>

      {status === "error" && (
        <p className="mt-4 text-sm text-rose-600">
          Could not analyse your data. Try again.
        </p>
      )}
      {insights?.length === 0 && (
        <p className="mt-4 text-sm">Nothing needs attention right now.</p>
      )}

      {insights?.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {insights.map((i) => (
            <li key={i.title} className={`border-l-4 pl-3 ${tones[i.tone]}`}>
              <p className="text-sm font-semibold">{i.title}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {i.text}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default Insights;
