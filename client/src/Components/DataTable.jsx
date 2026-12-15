import { useState } from "react";
import { muted, panel } from "./AppLayout";
import { t } from "../i18n";

const tones = {
  good: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  warn: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  bad: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  info: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
};

export const Badge = ({ tone, children }) => (
  <span
    className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}
  >
    {children}
  </span>
);

// columns: [{ label, render(row), right }]. tools: buttons shown next to the search box.
const DataTable = ({
  columns,
  rows,
  searchKeys,
  placeholder,
  emptyText = t("Nothing here yet"),
  tools,
}) => {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const visible = rows.filter((row) =>
    searchKeys.some((key) =>
      String(row[key] ?? "")
        .toLowerCase()
        .includes(query),
    ),
  );

  return (
    <section className={`${panel} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full sm:w-72 rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700"
        />
        {tools}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className={muted}>
              {columns.map((c) => (
                <th
                  key={c.label}
                  className={`px-6 py-3 font-medium ${c.right ? "text-right" : "text-left"}`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={row.id}
                className="border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
              >
                {columns.map((c) => (
                  <td
                    key={c.label}
                    className={`px-6 py-4 ${c.right ? "text-right tabular-nums" : ""}`}
                  >
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && (
          <p className={`p-8 text-center ${muted}`}>
            {rows.length === 0 ? emptyText : t("No matches for your search")}
          </p>
        )}
      </div>
    </section>
  );
};

export default DataTable;
