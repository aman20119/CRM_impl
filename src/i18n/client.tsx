"use client";

import { createContext, useContext } from "react";
import { getDictionary, type Dictionary, type Locale } from ".";

const I18nContext = createContext<{ t: Dictionary; locale: Locale } | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <I18nContext.Provider value={{ t: getDictionary(locale), locale }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
