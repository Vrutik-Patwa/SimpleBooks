import { useState } from "react";
import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import {
  BuildingOfficeIcon,
  ChartBarIcon,
  DocumentCheckIcon,
  HomeIcon,
  Square2StackIcon,
  TruckIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { useTheme } from "../context/themeContext";
import ThemeIcon from "../UI/ThemeIcon";
import logo from "../assets/logo.png";

const links = [
  { name: "Home", path: "/", icon: HomeIcon },
  { name: "Dashboard", path: "/dashboard", icon: ChartBarIcon },
  { name: "Invoices", path: "/invoicing", icon: Square2StackIcon },
  { name: "Inventory", path: "/inventory", icon: DocumentCheckIcon },
  { name: "Suppliers", path: "/suppliers", icon: TruckIcon },
  { name: "Customers", path: "/customers", icon: UsersIcon },
  { name: "Profile", path: "/profile", icon: BuildingOfficeIcon },
];

const SideBar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { theme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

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
          aria-label="Open menu"
          aria-expanded={menuOpen}
          className="fixed left-3 top-3 z-20 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xl text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        >
          ☰
        </button>
        {menuOpen && (
          <div className="fixed inset-0 z-30 flex">
            <nav
              aria-label="Main menu"
              className="flex h-full w-64 flex-col gap-1 overflow-y-auto bg-white p-4 dark:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="self-end px-2 text-2xl text-slate-900 dark:text-white"
              >
                ×
              </button>
              {links.map(({ name, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === "/"}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium ${
                      isActive
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 dark:text-slate-300"
                    }`
                  }
                >
                  <Icon className="size-6" aria-hidden="true" />
                  {name}
                </NavLink>
              ))}
              <div className="mt-auto px-2 text-slate-600 dark:text-slate-400">
                <ThemeIcon />
              </div>
            </nav>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu overlay"
              className="flex-1 bg-slate-950/60"
            />
          </div>
        )}
      </div>

      <div
        className={`${theme} sticky top-0 z-10 hidden md:block h-screen shrink-0`}
      >
        <motion.nav
          aria-label="Main"
          initial={false}
          animate={{ width: isOpen ? "14rem" : "4.5rem" }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          onHoverStart={() => setIsOpen(true)}
          onHoverEnd={() => setIsOpen(false)}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setIsOpen(false)}
          className="flex h-full flex-col gap-8 overflow-hidden border-r border-slate-200 bg-white px-3 py-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-3 px-1">
            <img
              src={logo}
              alt="SimpleBooks logo"
              className="size-10 shrink-0"
            />
            <span
              className={`font-bold text-slate-900 dark:text-white ${label}`}
            >
              SimpleBooks
            </span>
          </div>

          <ul className="flex flex-col gap-1">
            {links.map(({ name, path, icon: Icon }) => (
              <li key={path}>
                <NavLink
                  to={path}
                  end={path === "/"}
                  title={name}
                  className={({ isActive }) =>
                    `flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                    }`
                  }
                >
                  <Icon className="size-6 shrink-0" aria-hidden="true" />
                  <span className={label}>{name}</span>
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-auto px-2 text-slate-600 dark:text-slate-400">
            <ThemeIcon />
          </div>
        </motion.nav>
      </div>
    </>
  );
};

export default SideBar;
