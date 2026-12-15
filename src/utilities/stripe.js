// Stripe Payment Links, one per paid plan and billing period. Stripe hosts the
// checkout page, so no server or secret key is needed. Each link sends people
// back to /pricing?checkout=success after paying.
const LINKS = {
  pro: {
    monthly: import.meta.env.VITE_STRIPE_PRO_MONTHLY,
    yearly: import.meta.env.VITE_STRIPE_PRO_YEARLY,
  },
  business: {
    monthly: import.meta.env.VITE_STRIPE_BUSINESS_MONTHLY,
    yearly: import.meta.env.VITE_STRIPE_BUSINESS_YEARLY,
  },
};

export const billingPortal = import.meta.env.VITE_STRIPE_PORTAL;

export const stripeConnected = Object.values(LINKS).some(
  (link) => link.monthly || link.yearly
);

export const paymentLink = (plan, period) => LINKS[plan]?.[period];

const PENDING_KEY = "simplebooks-checkout";
const DAY = 24 * 60 * 60 * 1000;

// Every link returns to the same address, so remember what was being bought
export const goToCheckout = ({ plan, period, email }) => {
  const url = new URL(paymentLink(plan, period));
  if (email) url.searchParams.set("prefilled_email", email);
  localStorage.setItem(
    PENDING_KEY,
    JSON.stringify({ plan, period, startedAt: Date.now() })
  );
  window.location.assign(url.href);
};

// The plan that was being paid for, handed out only once
export const finishCheckout = () => {
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_KEY));
    localStorage.removeItem(PENDING_KEY);
    return pending && Date.now() - pending.startedAt < DAY ? pending : null;
  } catch {
    return null;
  }
};
