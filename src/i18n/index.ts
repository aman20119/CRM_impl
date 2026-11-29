import { de } from "./de";
import { en, type Dictionary } from "./en";

export const LOCALES = ["de", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "ah_locale";

const dictionaries: Record<Locale, Dictionary> = { de, en };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function fmt(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

export type { Dictionary };
