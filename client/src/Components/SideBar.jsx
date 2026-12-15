import { useState } from "react";
import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRightStartOnRectangleIcon,
  BuildingOfficeIcon,
  ChartBarIcon,
  CreditCardIcon,
  DocumentCheckIcon,
  HomeIcon,
  LanguageIcon,
  MoonIcon,
  Square2StackIcon,
  SunIcon,
  TruckIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { useTheme } from "../context/themeContext";
import { useData } from "../context/DataContext";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGES, t } from "../i18n";
import logo from "../assets/logo.png";
import { useLogOut } from "../context/SessionContext";

const links = [
  { name: "Home", path: "/home", icon: HomeIcon },
  { name: "Dashboard", path: "/dashboard", icon: ChartBarIcon },
  { name: "Invoices", path: "/invoicing", icon: Square2StackIcon },
  { name: "Inventory", path: "/inventory", icon: DocumentCheckIcon },
  { name: "Suppliers", path: "/suppliers", icon: TruckIcon },
  { name: "Customers", path: "/customers", icon: UsersIcon },
  { name: "Profile", path: "/profile", icon: BuildingOfficeIcon },
  { name: "Pricing", path: "/pricing", icon: CreditCardIcon, adminOnly: true },
];

const item =
  "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors";
const idle =
  "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white";
const mobileItem =
  "flex h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium";
const mobileIdle = "text-slate-600 dark:text-slate-300";

const SideBar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { theme, changeTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const logOut = useLogOut();
  const { isAdmin } = useData();
  const { lang, changeLanguage } = useLanguage();
  const shownLinks = links.filter((link) => isAdmin || !link.adminOnly);
  const otherLanguage = lang === "hi" ? "en" : "hi";

  const dark = theme === "dark";
  const ThemeGlyph = dark ? MoonIcon : SunIcon;
  const themeLabel = dark ? t("Dark mode") : t("Light mode");
  const themeHint = dark ? t("Switch to light mode") : t("Switch to dark mode");

  const label = `whitespace-nowrap transition-opacity duration-200 ${
    isOpen ? "opacity-100" : "opacity-0"
  }`;

  return (
    <>
      {/* Small screens */}
      <div className={`${theme} md:hidden`}>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label={t("Open menu")}
          aria-expanded={menuOpen}
          className="fixed left-3 top-3 z-20 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xl text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        >
          ☰
        </button>
        {menuOpen && (
          <div className="fixed inset-0 z-30 flex">
            <nav
              aria-label={t("Main menu")}
              className="flex h-full w-64 flex-col gap-1 overflow-y-auto bg-white p-4 dark:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={t("Close menu")}
                className="self-end px-2 text-2xl text-slate-900 dark:text-white"
              >
                ×
              </button>
              {shownLinks.map(({ name, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `${mobileItem} ${
                      isActive ? "bg-indigo-600 text-white" : mobileIdle
                    }`
                  }
                >
                  <Icon className="size-6" aria-hidden="true" />
                  {t(name)}
                </NavLink>
              ))}
              <div className="mt-auto flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => changeLanguage(otherLanguage)}
                  className={`${mobileItem} ${mobileIdle}`}
                >
                  <LanguageIcon className="size-6" aria-hidden="true" />
                  <span lang={otherLanguage}>{LANGUAGES[otherLanguage]}</span>
                </button>
                <button
                  type="button"
                  onClick={changeTheme}
                  title={themeHint}
                  className={`${mobileItem} ${mobileIdle}`}
                >
                  <ThemeGlyph className="size-6" aria-hidden="true" />
                  {themeLabel}
                </button>
                <button
                  type="button"
                  onClick={logOut}
                  className={`${mobileItem} ${mobileIdle}`}
                >
                  <ArrowRightStartOnRectangleIcon
                    className="size-6"
                    aria-hidden="true"
                  />
                  {t("Log out")}
                </button>
              </div>
            </nav>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label={t("Close menu")}
              className="flex-1 bg-slate-950/60"
            />
          </div>
        )}
      </div>

      <div
        className={`${theme} sticky top-0 z-10 hidden md:block h-screen shrink-0`}
      >
        <motion.nav
          aria-label={t("Main menu")}
          initial={false}
          animate={{ width: isOpen ? "14rem" : "4.5rem" }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          onHoverStart={() => setIsOpen(true)}
          onHoverEnd={() => setIsOpen(false)}
          onFocus={() => setIsOpen(true)}
          onBlur={(e) =>
            !e.currentTarget.contains(e.relatedTarget) && setIsOpen(false)
          }
          className="flex h-full flex-col gap-8 overflow-y-auto overflow-x-hidden [scrollbar-width:none] border-r border-slate-200 bg-white px-3 py-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-3 px-1">
            <img
              src={logo}
              alt={t("SimpleBooks logo")}
              className="size-10 shrink-0"
            />
            <span
              className={`font-bold text-slate-900 dark:text-white ${label}`}
            >
              SimpleBooks
            </span>
          </div>

          <ul className="flex flex-col gap-1">
            {shownLinks.map(({ name, path, icon: Icon }) => (
              <li key={path}>
                <NavLink
                  to={path}
                  title={t(name)}
                  className={({ isActive }) =>
                    `${item} ${isActive ? "bg-indigo-600 text-white" : idle}`
                  }
                >
                  <Icon className="size-6 shrink-0" aria-hidden="true" />
                  <span className={label}>{t(name)}</span>
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-auto flex flex-col gap-1">
            <button
              type="button"
              onClick={() => changeLanguage(otherLanguage)}
              title={LANGUAGES[otherLanguage]}
              className={`${item} ${idle}`}
            >
              <LanguageIcon className="size-6 shrink-0" aria-hidden="true" />
              <span lang={otherLanguage} className={label}>
                {LANGUAGES[otherLanguage]}
              </span>
            </button>
            <button
              type="button"
              onClick={changeTheme}
              title={themeHint}
              className={`${item} ${idle}`}
            >
              <ThemeGlyph className="size-6 shrink-0" aria-hidden="true" />
              <span className={label}>{themeLabel}</span>
            </button>
            <button
              type="button"
              onClick={logOut}
              title={t("Log out")}
              className={`${item} ${idle}`}
            >
              <ArrowRightStartOnRectangleIcon
                className="size-6 shrink-0"
                aria-hidden="true"
              />
              <span className={label}>{t("Log out")}</span>
            </button>
          </div>
        </motion.nav>
      </div>
    </>
  );
};

export default SideBar;
