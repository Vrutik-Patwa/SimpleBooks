import { Link } from "react-router-dom";
import { muted } from "./AppLayout";
import { t } from "../i18n";
import {
  formatCurrency,
  formatEstimate,
} from "../utilities/formatCurrency";

const trend = ({ slope, mean }) => {
  if (Math.abs(slope) < mean * 0.03) return t("Sales are steady");
  const amount = formatEstimate(Math.abs(slope));
  return slope > 0
    ? t("Sales are growing by about {amount} a month", { amount })
    : t("Sales are falling by about {amount} a month", { amount });
};

const number = "pl-3 text-right tabular-nums";

const lasts = (n) => {
  const urgent = "text-rose-600 dark:text-rose-400";
  if (n.stock <= 0) return [t("Out of stock"), urgent];
  if (!n.need) return [t("No recent sales"), muted];
  if (n.daysLeft < 1) return [t("Under a day"), urgent];
  if (n.daysLeft > 90) return [t("90+ days"), ""];
  return [
    t("{count} days", { count: n.daysLeft }),
    n.daysLeft < 30 ? "text-amber-700 dark:text-amber-400" : "",
  ];
};

const SalesForecast = ({ sales }) => {
  const { past, ahead } = sales;
  const bars = [
    ...past.map((m) => ({ ...m, value: m.amount })),
    ...ahead.map((m) => ({ ...m, value: m.expected, forecast: true })),
  ];
  const max = Math.max(1, ...bars.map((b) => b.value));

  return (
    <div className="min-w-0">
      <h3 className="font-semibold">{t("Sales forecast")}</h3>
      <p className={`text-sm ${muted}`}>
        {t("{trend}. Based on your invoices from {from} to {to}.", {
          trend: trend(sales),
          from: past[0].name,
          to: past[past.length - 1].name,
        })}
      </p>

      {/* The numbers are in the list below */}
      <div className="mt-4 flex h-32 gap-2" aria-hidden="true">
        {bars.map((b) => (
          <div key={b.key} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex w-full flex-1 items-end justify-center">
              <div
                className={`flex w-full max-w-8 flex-col justify-end overflow-hidden rounded-t-md ${
                  b.forecast
                    ? "border-2 border-b-0 border-dashed border-indigo-400 bg-indigo-500/10"
                    : "bg-indigo-500"
                }`}
                style={{ height: `${Math.max(2, (b.value / max) * 100)}%` }}
              >
                {b.soFar > 0 && (
                  <div
                    className="bg-indigo-500"
                    style={{ height: `${(b.soFar / b.value) * 100}%` }}
                  />
                )}
              </div>
            </div>
            <span
              className={`text-xs ${b.forecast ? "font-medium text-indigo-600 dark:text-indigo-400" : muted}`}
            >
              {b.name}
            </span>
          </div>
        ))}
      </div>
      <p className={`mt-2 text-xs ${muted}`}>
        {t("Dashed bars are the forecast. The filled part is already billed.")}
      </p>

      <dl className="mt-4 grid grid-cols-3 gap-3">
        {ahead.map((m) => (
          <div
            key={m.key}
            className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"
          >
            <dt className={`text-xs ${muted}`}>
              {m.soFar !== null
                ? t("{month} (this month)", { month: m.name })
                : m.name}
            </dt>
            <dd className="font-semibold tabular-nums">
              {formatEstimate(m.expected)}
            </dd>
            <dd className={`text-xs tabular-nums ${muted}`}>
              {m.soFar !== null
                ? t("{amount} so far", { amount: formatCurrency(m.soFar) })
                : t("{low} to {high}", {
                    low: formatEstimate(m.low),
                    high: formatEstimate(m.high),
                  })}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

const ProductNeeds = ({ needs }) => (
  <div className="min-w-0">
    <h3 className="font-semibold">{t("Product needs, next 30 days")}</h3>
    <p className={`text-sm ${muted}`}>
      {t(
        "Expected sales follow each product's monthly trend. The order covers them and keeps you above the low stock alert.",
      )}
    </p>
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className={muted}>
            {[t("Product"), t("Will sell"), t("In stock"), t("Lasts"), t("Order")].map(
              (heading, i) => (
                <th
                  key={heading}
                  className={`py-2 font-medium ${i ? number : "text-left"}`}
                >
                  {heading}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {needs.map((n) => {
            const [text, tone] = lasts(n);
            return (
              <tr
                key={n.id}
                className="border-t border-slate-100 dark:border-slate-800"
              >
                <td className="py-2 font-medium">{n.name}</td>
                <td className={`py-2 ${number}`}>{n.need}</td>
                <td className={`py-2 ${number}`}>{n.stock}</td>
                <td className={`py-2 ${number} ${tone}`}>{text}</td>
                <td
                  className={`py-2 font-semibold ${number} ${n.order ? "text-indigo-600 dark:text-indigo-400" : muted}`}
                >
                  {n.order || "–"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </div>
);

// result: from forecast(), or null when there isn't enough history yet
const Forecast = ({ result }) =>
  result ? (
    <div className="mt-6 grid gap-8 border-t border-slate-200 pt-6 dark:border-slate-800 lg:grid-cols-2">
      <SalesForecast sales={result.sales} />
      <ProductNeeds needs={result.needs} />
    </div>
  ) : (
    <p
      className={`mt-6 border-t border-slate-200 pt-6 text-sm dark:border-slate-800 ${muted}`}
    >
      {t("Forecasts need invoices from at least three months.")}{" "}
      <Link
        to="/invoicing"
        className="font-medium text-indigo-600 dark:text-indigo-400"
      >
        {t("Import past invoices from a CSV")}
      </Link>
    </p>
  );

export default Forecast;
