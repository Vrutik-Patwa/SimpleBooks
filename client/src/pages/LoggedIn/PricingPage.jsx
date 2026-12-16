import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckIcon } from "@heroicons/react/24/outline";
import AppLayout, { muted, panel } from "../../Components/AppLayout";
import Modal from "../../Components/Modal";
import { api } from "../../api";
import { today, useData } from "../../context/DataContext";
import { t } from "../../i18n";
import { formatDate } from "../../utilities/formatDate";
import { leaveFor } from "../../utilities/leave";
import { PLANS, planById, priceText } from "../../utilities/plans";

const PERIODS = ["monthly", "yearly"];

// For use mid-sentence: "billed monthly"
const periodWord = (period) => (period === "yearly" ? t("yearly") : t("monthly"));

// "₹299 a month"
const pricePer = (plan, period) =>
  period === "yearly"
    ? t("{price} a year", { price: priceText(plan, period) })
    : t("{price} a month", { price: priceText(plan, period) });

const primary =
  "rounded-lg bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60";
const secondary =
  "rounded-lg border border-slate-200 px-4 py-2 text-center text-sm font-medium hover:border-indigo-500 disabled:opacity-60 dark:border-slate-700";

// Switching without a payment, as a guest trying the plans does
const ChangePlan = ({ plan, label, period, onSwitch, onClose }) => (
  <Modal title={label} onClose={onClose}>
    <div className="space-y-3 text-sm">
      <p>
        {plan.id === "free"
          ? t("Your plan changes to Free straight away.")
          : t("{plan} costs {price}.", { plan: plan.name, price: pricePer(plan, period) })}
      </p>
      {plan.id !== "free" && <p className={muted}>{t("This switches the plan without taking a payment.")}</p>}
    </div>
    <div className="mt-6 flex flex-wrap justify-end gap-3">
      <button
        type="button"
        onClick={onClose}
        className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        {t("Cancel")}
      </button>
      <button type="button" onClick={onSwitch} className={primary}>
        {label}
      </button>
    </div>
  </Modal>
);

const PricingPage = () => {
  const { subscription, setSubscription, refreshSubscription } = useData();
  const [searchParams, setSearchParams] = useSearchParams();
  const [period, setPeriod] = useState(subscription.period ?? "monthly");
  const [choice, setChoice] = useState(null);
  const [notice, setNotice] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const current = planById(subscription.plan);
  const currentPeriod = subscription.period ?? "monthly";
  const viaStripe = current.id !== "free" && subscription.via === "stripe";

  // Stripe's checkout comes back to /pricing?checkout=success
  useEffect(() => {
    if (searchParams.get("checkout") !== "success") return;
    setSearchParams({}, { replace: true });
    setConfirming(true);
  }, [searchParams, setSearchParams]);

  // The plan changes when Stripe tells the server, usually within seconds
  useEffect(() => {
    if (!confirming) return undefined;
    setNotice({ text: t("Payment received. Your plan changes as soon as Stripe confirms it.") });
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      const latest = await refreshSubscription().catch(() => null);
      if (latest?.via === "stripe") {
        clearInterval(timer);
        setConfirming(false);
        setPeriod(latest.period);
        setNotice({
          text: t("Payment received. You're on {plan}, billed {period}.", {
            plan: planById(latest.plan).name,
            period: periodWord(latest.period),
          }),
        });
      } else if (tries >= 15) {
        clearInterval(timer);
        setConfirming(false);
        setNotice({ text: t("Stripe hasn't confirmed the payment yet. Reload this page in a minute.") });
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [confirming, refreshSubscription]);

  const isCurrent = (plan) =>
    plan.id === current.id && (plan.id === "free" || period === currentPeriod);

  const label = (plan) => {
    if (plan.id === current.id)
      return t("Switch to {period} billing", { period: periodWord(period) });
    return plan.monthly > current.monthly
      ? t("Upgrade to {plan}", { plan: plan.name })
      : t("Downgrade to {plan}", { plan: plan.name });
  };

  // To Stripe's checkout or billing page, which the server opens for this business
  const toStripe = async (page) => {
    setNotice(null);
    setLeaving(true);
    try {
      leaveFor((await page()).url);
    } catch (problem) {
      setLeaving(false);
      setNotice({ error: true, text: problem.message });
    }
  };

  const switchHere = (plan) => {
    setSubscription(
      plan.id === "free"
        ? { plan: "free" }
        : { plan: plan.id, period, since: today(), via: "demo" }
    );
    setNotice({
      text:
        plan.id === "free"
          ? t("You're on Free now.")
          : t("You're on {plan}, billed {period}.", {
              plan: plan.name,
              period: periodWord(period),
            }),
    });
    setChoice(null);
  };

  // A plan paid through Stripe is changed or cancelled on Stripe's billing page
  const choose = (plan) => {
    setNotice(null);
    if (subscription.billing === "stripe") {
      if (viaStripe) toStripe(api.billingPortal);
      else if (plan.id === "free") switchHere(plan);
      else toStripe(() => api.checkout(plan.id, period));
    } else if (subscription.billing === "off" && plan.id !== "free") {
      setNotice({ error: true, text: t("Paid plans aren't available yet.") });
    } else {
      setChoice(plan);
    }
  };

  const status =
    current.id === "free"
      ? t("Free forever. Upgrade when you need more.")
      : viaStripe
        ? t("Paid through Stripe since {date}", { date: formatDate(subscription.since) })
        : t("Switched on {date} without a payment", {
            date: formatDate(subscription.since),
          });

  const footnote = {
    stripe: t("Payments are handled by Stripe. You'll come back here once you've paid."),
    demo: t("Changing plans here doesn't take a payment, so you can try each one."),
    off: t("Paid plans aren't available yet."),
  }[subscription.billing];

  return (
    <AppLayout title={t("Pricing")} subtitle={t("Your plan, and what each plan includes")}>
      {notice && (
        <p
          role={notice.error ? "alert" : "status"}
          className={`rounded-lg px-4 py-3 text-sm ${
            notice.error
              ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
          }`}
        >
          {notice.text}
        </p>
      )}

      <section
        className={`${panel} flex flex-wrap items-center justify-between gap-4 p-6`}
      >
        <div className="min-w-0">
          <h2 className={`text-sm ${muted}`}>{t("Current plan")}</h2>
          <p className="mt-1 text-2xl font-semibold">
            {current.name}
            {current.id !== "free" && (
              <span className={`text-base font-normal ${muted}`}>
                {" "}
                · {pricePer(current, currentPeriod)}
              </span>
            )}
          </p>
          <p className={`mt-1 text-sm ${muted}`}>{status}</p>
        </div>
        {viaStripe && (
          <button
            type="button"
            disabled={leaving}
            onClick={() => toStripe(api.billingPortal)}
            className={secondary}
          >
            {t("Manage billing on Stripe")}
          </button>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={t("Billing period")}
          className="flex rounded-lg bg-slate-200/60 p-1 text-sm dark:bg-slate-800"
        >
          {PERIODS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={period === key}
              onClick={() => setPeriod(key)}
              className={`rounded-md px-3 py-1.5 font-medium ${
                period === key ? "bg-white shadow-sm dark:bg-slate-700" : muted
              }`}
            >
              {key === "yearly" ? t("Yearly") : t("Monthly")}
            </button>
          ))}
        </div>
        <p className={`text-sm ${muted}`}>
          {t("Yearly billing gets you 2 months free.")}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {PLANS.map((plan) => (
          <section
            key={plan.id}
            aria-label={plan.name}
            className={`${panel} flex flex-col p-6 ${
              plan.popular ? "ring-2 ring-indigo-500" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              {plan.popular && (
                <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {t("Most popular")}
                </span>
              )}
            </div>
            <p className={`text-sm ${muted}`}>{plan.tagline}</p>
            <p className="mt-4">
              <span className="text-3xl font-bold tabular-nums">
                {priceText(plan, period)}
              </span>
              <span className={muted}>
                {" "}
                /{period === "yearly" ? t("year") : t("month")}
              </span>
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2">
                  <CheckIcon
                    className="size-5 shrink-0 text-indigo-500"
                    aria-hidden="true"
                  />
                  {feature}
                </li>
              ))}
            </ul>
            {isCurrent(plan) ? (
              <p
                className={`mt-6 rounded-lg bg-slate-100 px-4 py-2 text-center text-sm font-medium dark:bg-slate-800 ${muted}`}
              >
                {t("Current plan")}
              </p>
            ) : (
              <button
                type="button"
                disabled={leaving}
                onClick={() => choose(plan)}
                className={`mt-6 ${plan.popular ? primary : secondary}`}
              >
                {label(plan)}
              </button>
            )}
          </section>
        ))}
      </div>

      {footnote && <p className={`text-sm ${muted}`}>{footnote}</p>}

      {choice && (
        <ChangePlan
          plan={choice}
          label={label(choice)}
          period={period}
          onSwitch={() => switchHere(choice)}
          onClose={() => setChoice(null)}
        />
      )}
    </AppLayout>
  );
};

export default PricingPage;
