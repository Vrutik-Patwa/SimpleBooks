import { useState } from "react";
import SideBar from "../../Components/SideBar";
import { useData } from "../../context/dataContext";
import { useTheme } from "../../context/themeContext";
import User from "../../UI/User";

export const panel =
  "rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";
export const muted = "text-slate-500 dark:text-slate-400";

// Sidebar, header, summary strip, loading and error states
const AppLayout = ({ title, subtitle, action, modal, stats, children }) => {
  const { theme } = useTheme();
  const { loading, error } = useData();
  const [open, setOpen] = useState(false);

  return (
    <main className={`${theme} h-screen w-full flex relative`}>
      <SideBar />
      <div className="flex-1 min-w-0 overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 md:pt-8 pb-8 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold font-spaceGrotesk">{title}</h1>
              {subtitle && <p className={`text-sm ${muted}`}>{subtitle}</p>}
            </div>
            <div className="flex items-center gap-4">
              {action && (
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  + {action}
                </button>
              )}
              <User />
            </div>
          </header>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-rose-100 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          {loading ? (
            <p role="status" className={`py-16 text-center ${muted}`}>
              Loading...
            </p>
          ) : (
            <>
              {stats && (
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
              )}
              {children}
            </>
          )}
        </div>
      </div>
      {open && modal(() => setOpen(false))}
    </main>
  );
};

export default AppLayout;
