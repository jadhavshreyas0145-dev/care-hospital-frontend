import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { T } from "../data/dictionary.js";
import { localizeDigits } from "./numbers.js";

export { formatDate, formatNumber, localizeDigits } from "./numbers.js";

/* Language switch: English, Hindi, Marathi. Components write English and call t("...");
   text with no entry in the dictionary simply stays in English. */
const IDX = { hi: 0, mr: 1 };
const norm = s => s.replace(/\s+/g, " ").trim();
const LangContext = createContext({ lang: "en", setLang: () => {}, t: s => s });

function readLang() {
  try { const saved = localStorage.getItem("care_lang"); if (saved === "hi" || saved === "mr") return saved; } catch (e) { /* private mode */ }
  return "en";
}

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(readLang);
  const setLang = useCallback(l => {
    const next = l === "hi" || l === "mr" ? l : "en";
    try { localStorage.setItem("care_lang", next); } catch (e) { /* private mode */ }
    setLangState(next);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    const englishTitle = document.documentElement.dataset.titleEn || document.title;
    document.documentElement.dataset.titleEn = englishTitle;
    const row = T[norm(englishTitle)];
    document.title = lang !== "en" && row ? englishTitle.replace(norm(englishTitle), row[IDX[lang]]) : englishTitle;
  }, [lang]);
  const value = useMemo(() => ({
    lang, setLang,
    t: s => {
      if (lang === "en" || typeof s !== "string") return s;
      const key = norm(s), row = T[key];
      return localizeDigits(row ? s.replace(key, row[IDX[lang]]) : s, lang);
    },
  }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

export function LangSwitch() {
  const { lang, setLang, t } = useLang();
  return (
    <div className="langsw" role="group" aria-label={t("Language")}>
      {[["en", "English"], ["hi", "हिंदी"], ["mr", "मराठी"]].map(([code, label]) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}>{label}</button>
      ))}
    </div>
  );
}
