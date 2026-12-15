import hi from "./hi";

export const LANGUAGES = { en: "English", hi: "हिन्दी" };
const dictionaries = { hi };
let current = "en";

export const language = () => current;

export const setLanguage = (lang) => {
  current = lang in LANGUAGES ? lang : "en";
};

// Both use Indian digit grouping with 0-9; only month and day names change
export const locale = () => (current === "hi" ? "hi-IN" : "en-IN");

// The English text is the key, so English needs no dictionary. Placeholders
// like {name} are filled from values after translating.
export const t = (text, values) => {
  const dictionary = dictionaries[current];
  if (import.meta.env.DEV && dictionary && !(text in dictionary)) {
    console.warn(`No ${current} translation for "${text}"`);
  }
  const translated = dictionary?.[text] ?? text;
  if (!values) return translated;
  return translated.replace(/\{(\w+)\}/g, (placeholder, name) =>
    name in values ? values[name] : placeholder,
  );
};
