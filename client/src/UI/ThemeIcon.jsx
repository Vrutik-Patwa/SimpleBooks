import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";
import { useTheme } from "../context/themeContext";
import { t } from "../i18n";

const ThemeIcon = () => {
  const { theme, changeTheme } = useTheme();
  const dark = theme === "dark";
  const Icon = dark ? MoonIcon : SunIcon;
  const label = dark ? t("Switch to light mode") : t("Switch to dark mode");

  return (
    <button
      type="button"
      onClick={changeTheme}
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-lg text-default-600 hover:bg-default-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <Icon className="size-6" />
    </button>
  );
};

export default ThemeIcon;
