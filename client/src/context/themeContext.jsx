import { createContext, useContext, useEffect, useState } from "react";

const THEME_KEY = "simplebooks-theme";

const themeContext = createContext();

export function useTheme() {
  return useContext(themeContext);
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // the theme just resets on reload
    }
    // Also on <html>, for pop-ups that render outside the page wrappers
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.style.colorScheme = theme;
  }, [theme]);

  const changeTheme = () => {
    setTheme((prevTheme) => (prevTheme === "light" ? "dark" : "light"));
  };

  return (
    <themeContext.Provider value={{ changeTheme, theme, setTheme }}>
      {children}
    </themeContext.Provider>
  );
}
