import { t } from "../i18n";

// Placeholder prices and limits: replace with your own.
// The words are getters so they come out in the language picked when they are read.
export const PLANS = [
  {
    id: "free",
    get name() {
      return t("Free");
    },
    monthly: 0,
    yearly: 0,
    get tagline() {
      return t("For trying things out");
    },
    get features() {
      return [t("20 invoices a month"), t("Up to 25 customers"), t("Basic dashboard")];
    },
  },
  {
    id: "pro",
    get name() {
      return t("Pro");
    },
    monthly: 299,
    yearly: 2990,
    get tagline() {
      return t("For growing shops");
    },
    popular: true,
    get features() {
      return [
        t("Unlimited invoices"),
        t("Unlimited customers"),
        t("Inventory tracking"),
        t("Full dashboard"),
      ];
    },
  },
  {
    id: "business",
    get name() {
      return t("Business");
    },
    monthly: 799,
    yearly: 7990,
    get tagline() {
      return t("For teams");
    },
    get features() {
      return [t("Everything in Pro"), t("Up to 5 users"), t("Priority support")];
    },
  },
];

export const planById = (id) => PLANS.find((plan) => plan.id === id) ?? PLANS[0];

// period is "monthly" or "yearly"
export const priceText = (plan, period) =>
  `₹${plan[period].toLocaleString("en-IN")}`;
