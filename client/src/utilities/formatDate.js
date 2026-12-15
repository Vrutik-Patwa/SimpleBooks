import { locale } from "../i18n";

// "14 Dec 2026", or "14 दिस॰ 2026" in Hindi
export const formatDate = (
  date,
  options = { day: "numeric", month: "short", year: "numeric" },
) => new Date(date).toLocaleDateString(locale(), options);
