import { createContext, Fragment, useContext, useEffect, useState } from "react";
import { LANGUAGES, setLanguage } from "../i18n";

const LANGUAGE_KEY = "simplebooks-language";

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

const savedLanguage = () => {
  try {
    const lang = localStorage.getItem(LANGUAGE_KEY);
    return lang in LANGUAGES ? lang : "en";
  } catch {
    return "en";
  }
};

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const initial = savedLanguage();
    setLanguage(initial);
    return initial;
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_KEY, lang);
    } catch {
      // the language just resets on reload
    }
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLanguage = (next) => {
    setLanguage(next);
    setLang(next);
  };

  return (
    <LanguageContext.Provider value={{ lang, changeLanguage }}>
      {/* Pages read text through t() rather than this context, so they are
          remounted to pick up a new language */}
      <Fragment key={lang}>{children}</Fragment>
    </LanguageContext.Provider>
  );
}
