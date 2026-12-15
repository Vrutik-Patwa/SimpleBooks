import { t } from "../i18n";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export const googleConfigured = Boolean(CLIENT_ID);

let loading = null;

// Browsers only allow the Google window if it opens straight from the click,
// so the script has to be loaded before then
export const loadGoogle = () => {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error(t("Couldn't reach Google. Check your connection and try again.")));
    };
    document.head.append(script);
  });
  return loading;
};

const readProfile = async (accessToken) => {
  const response = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error();
  const { email, name } = await response.json();
  return { email, name };
};

export const signInWithGoogle = () =>
  new Promise((resolve, reject) => {
    const oauth = window.google?.accounts?.oauth2;
    if (!oauth) {
      loadGoogle().catch(() => {});
      reject(new Error(t("Google sign-in is still loading. Try again in a moment.")));
      return;
    }
    oauth
      .initTokenClient({
        client_id: CLIENT_ID,
        scope: "openid email profile",
        callback: (response) => {
          if (response.error) {
            reject(new Error(t("Google didn't sign you in. Try again.")));
            return;
          }
          readProfile(response.access_token)
            .then(resolve)
            .catch(() =>
              reject(new Error(t("Couldn't read your Google profile. Try again."))),
            );
        },
        error_callback: ({ type }) =>
          reject(
            new Error(
              type === "popup_closed"
                ? t("The Google window was closed before you signed in.")
                : t(
                    "The Google window couldn't open. Allow pop-ups for this site and try again.",
                  )
            )
          ),
      })
      .requestAccessToken();
  });
