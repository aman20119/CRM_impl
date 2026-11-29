export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = "ah_theme";

export function isTheme(v: unknown): v is Theme {
  return v === "light" || v === "dark";
}
