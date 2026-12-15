import { Link } from "react-router-dom";
import { useTheme } from "../context/themeContext";
import { t } from "../i18n";

const NotFound = () => {
  const { theme } = useTheme();

  return (
    <div className={theme}>
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <p className="text-6xl font-bold text-indigo-600">404</p>
        <h1 className="text-2xl font-bold">{t("Page not found")}</h1>
        <p className="text-slate-500 dark:text-slate-400">
          {t("The page you are looking for does not exist.")}
        </p>
        <Link
          to="/"
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          {t("Go home")}
        </Link>
      </main>
    </div>
  );
};

export default NotFound;
