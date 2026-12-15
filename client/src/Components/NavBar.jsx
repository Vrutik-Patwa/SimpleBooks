import { useEffect, useState } from "react";
import { LanguageIcon } from "@heroicons/react/24/outline";
import ThemeIcon from "../UI/ThemeIcon";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGES, t } from "../i18n";
import {
  Navbar,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  NavbarMenuToggle,
  NavbarMenu,
  NavbarMenuItem,
  Link,
  Button,
  Divider,
} from "@nextui-org/react";

import { NavLink, useLocation } from "react-router-dom";

const navLinks = {
  Home: "/home",
  Features: "/features",
  Customers: "/customers",
  Inventory: "/inventory",
  Invoices: "/invoicing",
  Dashboard: "/dashboard",
  Pricing: "/pricing",
};

const NavBar = () => {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { lang, changeLanguage } = useLanguage();
  const otherLanguage = lang === "hi" ? "en" : "hi";

  // Close the phone menu after picking a page
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div>
      <Navbar isMenuOpen={menuOpen} onMenuOpenChange={setMenuOpen}>
        <NavbarContent className="lg:hidden" justify="start">
          <NavbarMenuToggle
            aria-label={menuOpen ? t("Close menu") : t("Open menu")}
          />
        </NavbarContent>

        <NavbarBrand>
          <Link as={NavLink} to="/home">
            <p className="font-bold text-inherit">SimpleBooks</p>
          </Link>
        </NavbarBrand>

        <NavbarContent className="hidden lg:flex gap-4" justify="center">
          {Object.entries(navLinks).map(([label, path]) => {
            const isActive = pathname === path;

            return (
              <NavbarItem key={label} isActive={isActive}>
                <Link
                  as={NavLink}
                  to={path}
                  color={isActive ? "primary" : "foreground"}
                >
                  {t(label)}
                </Link>
              </NavbarItem>
            );
          })}
        </NavbarContent>

        <NavbarContent justify="end" className="gap-2 sm:gap-4">
          <NavbarItem>
            <Button as={NavLink} to="/signin" color="primary" variant="flat">
              {t("Sign in")}
            </Button>
          </NavbarItem>
          <NavbarItem className="hidden sm:flex">
            <Button as={NavLink} to="/signup" color="primary">
              {t("Sign up")}
            </Button>
          </NavbarItem>
          {/* Below 360px there's no room, so it moves into the menu */}
          <NavbarItem className="max-[359px]:hidden">
            <button
              type="button"
              onClick={() => changeLanguage(otherLanguage)}
              lang={otherLanguage}
              title={LANGUAGES[otherLanguage]}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-default-600 hover:bg-default-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <LanguageIcon className="size-6" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">
                {LANGUAGES[otherLanguage]}
              </span>
            </button>
          </NavbarItem>
          <NavbarItem>
            <ThemeIcon />
          </NavbarItem>
        </NavbarContent>

        <NavbarMenu>
          {Object.entries(navLinks).map(([label, path]) => (
            <NavbarMenuItem key={label} isActive={pathname === path}>
              <Link
                as={NavLink}
                to={path}
                size="lg"
                className="w-full py-2"
                color={pathname === path ? "primary" : "foreground"}
              >
                {t(label)}
              </Link>
            </NavbarMenuItem>
          ))}
          <NavbarMenuItem className="sm:hidden" isActive={pathname === "/signup"}>
            <Link
              as={NavLink}
              to="/signup"
              size="lg"
              className="w-full py-2"
              color="primary"
            >
              {t("Sign up")}
            </Link>
          </NavbarMenuItem>
          <NavbarMenuItem className="min-[360px]:hidden">
            <button
              type="button"
              onClick={() => changeLanguage(otherLanguage)}
              lang={otherLanguage}
              className="flex w-full items-center gap-2 py-2 text-large text-foreground"
            >
              <LanguageIcon className="size-6" aria-hidden="true" />
              {LANGUAGES[otherLanguage]}
            </button>
          </NavbarMenuItem>
        </NavbarMenu>
      </Navbar>
      <Divider className="my-0" />
    </div>
  );
};

export default NavBar;
