/**
 * Appearance for the signed-in system only.
 * The public website never gets these classes.
 */
export type ThemeMode = "dark" | "light" | "system";

export const THEME_KEY = "site99:theme";
const EVENT = "site99:theme-change";
/** What people see until they choose for themselves. */
export const DEFAULT_THEME: ThemeMode = "light";
/** Everybody went back to light at this moment. A choice made after it counts as before. */
const LIGHT_AGAIN = "2027-01-02T18:45:00Z", LIGHT_KEY = "site99:light-again-1";

/**
 * The appearance saved on an account. "dark" was the old starting value for everyone,
 * so it only counts as a choice when the person picked it (theme_set_at is filled in).
 */
export function savedTheme(row: { theme?: string | null; theme_set_at?: string | null } | null | undefined): ThemeMode {
  const v = row?.theme;
  if (v === "light") return v;
  if (v === "system" && row?.theme_set_at && row.theme_set_at > LIGHT_AGAIN) return v;
  if (v === "dark" && row?.theme_set_at && row.theme_set_at > LIGHT_AGAIN) return "dark";
  return DEFAULT_THEME;
}

export function readTheme(): ThemeMode {
  if (typeof window === "undefined") return DEFAULT_THEME;
  if (!window.localStorage.getItem(LIGHT_KEY)) { window.localStorage.setItem(LIGHT_KEY, "1"); window.localStorage.removeItem(THEME_KEY); }
  const v = window.localStorage.getItem(THEME_KEY);
  return v === "light" || v === "system" || v === "dark" ? v : DEFAULT_THEME;
}

export function resolveTheme(mode: ThemeMode): "dark" | "light" {
  if (mode !== "system") return mode;
  if (typeof window === "undefined" || !window.matchMedia) return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/** Puts the deck classes on an element (shell root or <body>). */
export function applyThemeClasses(el: HTMLElement, mode: ThemeMode) {
  el.classList.add("deck");
  el.classList.toggle("deck-light", resolveTheme(mode) === "light");
}

export function setTheme(mode: ThemeMode) {
  window.localStorage.setItem(THEME_KEY, mode);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: mode }));
}

export function onThemeChange(fn: (mode: ThemeMode) => void) {
  const handler = (e: Event) => fn((e as CustomEvent).detail as ThemeMode);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

export const THEME_LABELS: Record<ThemeMode, string> = {
  dark: "Dark",
  light: "Light",
  system: "Match my device",
};
