import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckIcon } from "@heroicons/react/24/outline";
import AppLayout, { muted, panel } from "../../Components/AppLayout";
import Modal from "../../Components/Modal";
import { today, useData } from "../../context/DataContext";
import { t } from "../../i18n";
import { useSession } from "../../context/SessionContext";
import { formatDate } from "../../utilities/formatDate";
import { PLANS, planById, priceText } from "../../utilities/plans";
import {
  billingPortal,
  finishCheckout,
  goToCheckout,
  paymentLink,
  stripeConnected,
} from "../../utilities/stripe";

const PERIODS = ["monthly", "yearly"];

// For use mid-sentence: "billed monthly"
const periodWord = (period) => (period === "yearly" ? t("yearly") : t("monthly"));

// "₹299 a month"
const pricePer = (plan, period) =>
  period === "yearly"
    ? t("{price} a year", { price: priceText(plan, period) })
    : t("{price} a month", { price: priceText(plan, period) });

const primary =
  "rounded-lg bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-700";
const secondary =
  "rounded-lg border border-slate-200 px-4 py-2 text-center text-sm font-medium hover:border-indigo-500 dark:border-slate-700";

const ChangePlan = ({
  plan,
  label,
  period,
  current,
  currentPeriod,
  viaStripe,
  onCheckout,
  onSwitch,
  onClose,
}) => {
  const link = plan.id !== "free" && paymentLink(plan.id, period);

  return (
    <Modal title={label} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p>
          {plan.id === "free"
            ? t("Your plan changes to Free straight away.")
            : t("{plan} costs {price}.", {
                plan: plan.name,
                price: pricePer(plan, period),
              })}
        </p>
        {viaStripe && (
          <p className="rounded-lg bg-amber-100 px-3 py-2 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            {t("You pay for {plan} {period} through Stripe.", {
              plan: current.name,
              period: periodWord(currentPeriod),
            })}{" "}
            {link
              ? t(
                  "Paying for {plan} {period} starts a new subscription, so cancel the old one in Stripe billing afterwards.",
                  { plan: plan.name, period: periodWord(period) },
                )
              : t("Cancel it in Stripe billing too, or Stripe will keep charging you.")}
          </p>
        )}
        {!link && plan.id !== "free" && (
          <p className={muted}>
            {t(
              "Stripe isn't set up for this plan yet, so this switches it without taking a payment.",
            )}
          </p>
        )}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {t("Cancel")}
        </button>
        {viaStripe && billingPortal && (
          <a href={billingPortal} target="_blank" rel="noreferrer" className={secondary}>
            {t("Open Stripe billing")}
          </a>
        )}
        <button type="button" onClick={link ? onCheckout : onSwitch} className={primary}>
          {link ? t("Continue to Stripe") : label}
        </button>
      </div>
    </Modal>
  );
};

const PricingPage = () => {
  const { subscription, setSubscription, profile } = useData();
  const { user } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const [period, setPeriod] = useState(subscription.period ?? "monthly");
  const [choice, setChoice] = useState(null);
  const [notice, setNotice] = useState(null);

  const current = planById(subscription.plan);
  const currentPeriod = subscription.period ?? "monthly";
  const viaStripe = current.id !== "free" && subscription.via === "stripe";

  // Stripe's payment links come back to /pricing?checkout=success
  useEffect(() => {
    if (searchParams.get("checkout") !== "success") return;
    const paid = finishCheckout();
    if (paid) {
      setSubscription({
        plan: paid.plan,
        period: paid.period,
        since: today(),
        via: "stripe",
      });
      setPeriod(paid.period);
      setNotice({
        text: t("Payment received. You're on {plan}, billed {period}.", {
          plan: planById(paid.plan).name,
          period: periodWord(paid.period),
        }),
      });
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, setSubscription]);

  const isCurrent = (plan) =>
    plan.id === current.id && (plan.id === "free" || period === currentPeriod);

  const label = (plan) => {
    if (plan.id === current.id)
      return t("Switch to {period} billing", { period: periodWord(period) });
    return plan.monthly > current.monthly
      ? t("Upgrade to {plan}", { plan: plan.name })
      : t("Downgrade to {plan}", { plan: plan.name });
  };

  const checkout = (plan) => {
    try {
      goToCheckout({
        plan: plan.id,
        period,
        email: (!user?.guest && user?.email) || profile.email,
      });
    } catch {
      setChoice(null);
      setNotice({
        error: true,
        text: t("The Stripe link for {plan} isn't a valid web address.", {
          plan: plan.name,
        }),
      });
    }
  };

  // Straight to Stripe, unless there's something to confirm first
  const choose = (plan) => {
    setNotice(null);
    if (plan.id !== "free" && paymentLink(plan.id, period) && !viaStripe) {
      checkout(plan);
    } else {
      setChoice(plan);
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

  const status =
    current.id === "free"
      ? t("Free forever. Upgrade when you need more.")
      : viaStripe
        ? t("Paid through Stripe since {date}", { date: formatDate(subscription.since) })
        : t("Switched on {date} without a payment", {
            date: formatDate(subscription.since),
          });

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
        {viaStripe && billingPortal && (
          <a href={billingPortal} target="_blank" rel="noreferrer" className={secondary}>
            {t("Manage billing on Stripe")}
          </a>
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
                onClick={() => choose(plan)}
                className={`mt-6 ${plan.popular ? primary : secondary}`}
              >
                {label(plan)}
              </button>
            )}
          </section>
        ))}
      </div>

      <p className={`text-sm ${muted}`}>
        {stripeConnected
          ? t("Payments are handled by Stripe. You'll come back here once you've paid.")
          : t("Stripe isn't connected yet, so changing plans here doesn't take a payment.")}
      </p>

      {choice && (
        <ChangePlan
          plan={choice}
          label={label(choice)}
          period={period}
          current={current}
          currentPeriod={currentPeriod}
          viaStripe={viaStripe}
          onCheckout={() => checkout(choice)}
          onSwitch={() => switchHere(choice)}
          onClose={() => setChoice(null)}
        />
      )}
    </AppLayout>
  );
};

export default PricingPage;
