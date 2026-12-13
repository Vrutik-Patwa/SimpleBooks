import React from "react";
import { MdDarkMode } from "react-icons/md";
import { useTheme } from "../context/themeContext";
import ThemeIcon from "../UI/ThemeIcon";
// import Logo from "./Logo";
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
import { TbSun } from "react-icons/tb";

import { NavLink, useLocation } from "react-router-dom";

// const { darkMode, changeTheme } = useTheme();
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

  return (
    <div>
      <Navbar className="h-18">
        <NavbarBrand>
          {/* <Logo /> */}
          <Link href="/">
            <p className="font-bold text-inherit">SimpleBooks</p>
          </Link>
        </NavbarBrand>

        <NavbarContent className="hidden sm:flex gap-4" justify="center">
          {Object.entries(navLinks).map(([label, path]) => {
            const isActive = pathname === path;

            return (
              <NavbarItem key={label} isActive={isActive}>
                <Link
                  as={NavLink}
                  to={path}
                  color={isActive ? "primary" : "foreground"}
                >
                  {label}
                </Link>
              </NavbarItem>
            );
          })}
        </NavbarContent>

        <NavbarContent justify="end">
          <NavbarItem className="lg:flex">
            <Button as={NavLink} to="/signin" color="primary" variant="flat">
              Sign In
            </Button>
          </NavbarItem>
          <NavbarItem>
            <ThemeIcon />
          </NavbarItem>
        </NavbarContent>
      </Navbar>
      <Divider className="my-0" />
    </div>
  );
};

export default NavBar;
