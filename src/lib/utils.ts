import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const localeTag = (locale: string) => (locale === "en" ? "en-GB" : "de-DE");

export function formatEUR(value: number, locale = "de") {
  return new Intl.NumberFormat(localeTag(locale), { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);
}

export function formatNumber(value: number, locale = "de") {
  return new Intl.NumberFormat(localeTag(locale)).format(value);
}

export function formatDate(value: Date | string | null | undefined, locale = "de", withTime = false) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(localeTag(locale), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}

export function daysBetween(a: Date, b: Date = new Date()) {
  return Math.floor((b.getTime() - a.getTime()) / 86_400_000);
}

export function daysFromNow(days: number) {
  return new Date(Date.now() + days * 86_400_000);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
