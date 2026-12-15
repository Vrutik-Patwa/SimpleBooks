import { useNavigate } from "react-router-dom";
import { useData } from "../context/DataContext";
import { t } from "../i18n";
import { saveSession } from "./auth";

// Accounts are kept in this browser until SimpleBooks has a server
const ACCOUNTS_KEY = "simplebooks-accounts";

export const PROVIDERS = { google: "Google", x: "X", github: "GitHub" };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY)) ?? [];
  } catch {
    return [];
  }
};

const save = (account) =>
  localStorage.setItem(
    ACCOUNTS_KEY,
    JSON.stringify([...load().filter((a) => a.id !== account.id), account])
  );

const clean = (email) => email.trim().toLowerCase();

export const findAccount = (email) =>
  load().find((account) => account.email === clean(email));

// "priya.nair@shop.in" becomes "Priya Nair"
const nameFromEmail = (email) =>
  email
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

const fail = (message, field) => Object.assign(new Error(message), { field });

const toHex = (bytes) =>
  [...new Uint8Array(bytes)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

const fromHex = (hex) =>
  new Uint8Array(hex.match(/../g).map((pair) => parseInt(pair, 16)));

// Only a salted hash is saved, so the password can't be read back from storage
const hash = async (password, salt) => {
  if (!crypto.subtle) {
    throw fail(
      t("Accounts need a secure page. Open SimpleBooks on localhost or an https address.")
    );
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(salt), iterations: 100000 },
    key,
    256
  );
  return toHex(bits);
};

const withPassword = async (account, password) => {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return {
    ...account,
    salt,
    hash: await hash(password, salt),
    providers: [...new Set([...account.providers, "password"])],
  };
};

const newAccount = ({ email, name, ...details }) => ({
  id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  email: clean(email),
  name: name?.trim() || nameFromEmail(clean(email)),
  ...details,
  providers: [],
  createdAt: new Date().toISOString(),
});

const startSession = (account) =>
  saveSession(`account-${account.id}`, account.name, account.email);

export const signUp = async ({ password, ...details }) => {
  if (findAccount(details.email)) {
    throw fail(t("An account with this email already exists. Sign in instead."), "email");
  }
  const account = await withPassword(newAccount(details), password);
  save(account);
  startSession(account);
};

export const signIn = async (email, password) => {
  const account = findAccount(email);
  if (account && !account.hash) {
    const providers = account.providers.map((id) => PROVIDERS[id]).join(` ${t("or")} `);
    throw fail(
      t(
        'This account signs in with {providers}. Use that button below, or choose a password with "Forgot password?".',
        { providers },
      )
    );
  }
  if (!account || (await hash(password, account.salt)) !== account.hash) {
    throw fail(t("Wrong email or password"));
  }
  startSession(account);
};

export const resetPassword = async (email, password) => {
  const account = findAccount(email);
  if (!account) throw fail(t("No account uses this email"), "email");
  save(await withPassword(account, password));
};

// The first sign-in with a provider creates the account; later ones reuse it
export const socialSignIn = (provider, { email, name }) => {
  const account = findAccount(email) ?? newAccount({ email, name });
  const linked = {
    ...account,
    providers: [...new Set([...account.providers, provider])],
  };
  save(linked);
  startSession(linked);
};

// Every way of signing in finishes here
export const useEnterApp = () => {
  const { setRole } = useData();
  const navigate = useNavigate();
  return (role = "admin") => {
    setRole(role);
    navigate("/home");
  };
};
