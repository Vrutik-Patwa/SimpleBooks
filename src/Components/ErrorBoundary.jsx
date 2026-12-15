import { Component } from "react";
import { useTheme } from "../context/themeContext";
import { t } from "../i18n";

const button =
  "rounded-lg px-5 py-2 text-sm font-semibold border border-slate-200 hover:border-indigo-500 dark:border-slate-700";

const CrashScreen = () => {
  const { theme } = useTheme();

  return (
    <div className={theme}>
      <main
        role="alert"
        className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center text-slate-900 dark:bg-slate-950 dark:text-slate-100"
      >
        <h1 className="text-2xl font-bold">{t("Something went wrong")}</h1>
        <p className="max-w-md text-slate-500 dark:text-slate-400">
          {t("This page ran into a problem. Your data is still saved in this browser.")}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={`${button} border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700`}
          >
            {t("Reload page")}
          </button>
          <a href="/home" className={button}>
            {t("Go home")}
          </a>
        </div>
      </main>
    </div>
  );
};

// Shows a crash screen instead of a blank page. Clears when the page changes.
class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    return this.state.error ? <CrashScreen /> : this.props.children;
  }
}

export default ErrorBoundary;
