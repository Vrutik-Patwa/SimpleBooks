import { language, t } from "../i18n";

// The server keeps the sign-in in a cookie on the app's own address. In development,
// Vite passes /api on to the server (see vite.config.js).
export class ApiError extends Error {
  constructor(message, status = 0, fields = {}) {
    super(message);
    this.status = status;
    // The first problem with each field, such as { email: "..." }
    this.fields = fields;
  }
}

// The server's messages that the forms' own checks can't catch first, in the app's language
const translated = () => ({
  "Wrong email or password": t("Wrong email or password"),
  "Too many wrong passwords. Try again in 5 minutes.": t(
    "Too many wrong passwords. Try again in 5 minutes.",
  ),
  "An account with this email already exists. Sign in instead.": t(
    "An account with this email already exists. Sign in instead.",
  ),
  "The stock changed while saving. Try again.": t("The stock changed while saving. Try again."),
  "This email already has a SimpleBooks account": t("This email already has a SimpleBooks account"),
  "This invite link has expired or was already used. Ask your admin for a new one.": t(
    "This invite link has expired or was already used. Ask your admin for a new one.",
  ),
  "That sign-in took too long. Start again from the sign-in page.": t(
    "That sign-in took too long. Start again from the sign-in page.",
  ),
  "You can't remove yourself": t("You can't remove yourself"),
  "This link has expired or was already used. Ask for a new one.": t(
    "This link has expired or was already used. Ask for a new one.",
  ),
  "Resetting passwords by email isn't set up on this server yet.": t(
    "Resetting passwords by email isn't set up on this server yet.",
  ),
  "Couldn't send the email. Try again in a few minutes.": t(
    "Couldn't send the email. Try again in a few minutes.",
  ),
  "You already pay through Stripe. Change or cancel your plan in Stripe billing.": t(
    "You already pay through Stripe. Change or cancel your plan in Stripe billing.",
  ),
  "Payments aren't set up on this server yet.": t("Payments aren't set up on this server yet."),
  "Stripe isn't answering right now. Try again in a minute.": t(
    "Stripe isn't answering right now. Try again in a minute.",
  ),
});

const say = (message) => translated()[message] ?? message;

export const request = async (method, path, body) => {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        // The server writes its emails, such as invites, in the app's language
        "Accept-Language": language(),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(t("Can't reach the SimpleBooks server. Check your connection and try again."));
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (response.ok) return data;

  if (response.status === 429 && !data) {
    throw new ApiError(t("Too many tries. Wait a minute, then try again."), 429);
  }
  const fields = Object.fromEntries(
    Object.entries(data?.errors ?? {}).map(([field, messages]) => [field, say(messages[0])]),
  );
  const message = data?.detail
    ? say(data.detail)
    : (Object.values(fields)[0] ?? t("That didn't save. Reload the page and try again."));
  throw new ApiError(message, response.status, fields);
};
