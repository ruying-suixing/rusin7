import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { siteConfig } from "~/config";
import {
  type Language,
  type TranslationKey,
  htmlLang,
  languageCookie,
  parseLanguageCookie,
  translations,
} from "~/lib/i18n";

interface LanguageContextValue {
  language: Language;
  toggleLanguage: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  initialLanguage,
  children,
}: {
  initialLanguage: Language;
  children: React.ReactNode;
}) {
  const [language, setLanguage] = useState(initialLanguage);

  // Static HTML is prerendered with the default language. Restore the visitor's
  // stored choice once, on the client, so the cookie still wins after hydration.
  useEffect(() => {
    const stored = parseLanguageCookie(document.cookie);
    setLanguage(stored);
    document.documentElement.lang = htmlLang[stored];
  }, []);

  // Keep the tab title in sync with the configured per-language title.
  useEffect(() => {
    document.title =
      siteConfig.title[language] || siteConfig.name[language];
  }, [language]);

  const toggleLanguage = useCallback(() => {
    const next = language === "zh" ? "en" : "zh";
    setLanguage(next);
    // A cookie (not localStorage) so the server renders this language next time.
    document.cookie = `${languageCookie}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = htmlLang[next];
  }, [language]);

  const t = useCallback(
    (key: TranslationKey) => {
      return translations[language][key];
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
