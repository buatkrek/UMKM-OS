// Appearance + language preferences. Stored on the backend per user; a local cache gives
// an instant first paint and covers the login screen before a session exists.
import { setLanguage, setFormats, getLanguage } from "../i18n/index.js";

const CACHE_KEY = "umkm_prefs_v1";
const DEFAULTS = { theme: "system", language: "id", date_format: "DD MMM YYYY", number_format: "id-ID", default_period: "month" };
const VALID = {
  theme: ["light", "dark", "system"],
  language: ["id", "en"],
  date_format: ["DD MMM YYYY", "DD/MM/YYYY", "YYYY-MM-DD"],
  number_format: ["id-ID", "en-US"],
  default_period: ["day", "week", "month", "quarter", "year"],
};

let prefs = { ...DEFAULTS };
let currency = "IDR";
const listeners = new Set();
let mediaQuery = null;

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeCache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ preferences: prefs, currency }));
  } catch {
    /* ignore */
  }
}

function sanitize(next) {
  const out = { ...prefs };
  for (const key of Object.keys(DEFAULTS)) {
    if (next && typeof next[key] === "string" && VALID[key].includes(next[key])) out[key] = next[key];
  }
  return out;
}

function systemTheme() {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function resolvedTheme() {
  return prefs.theme === "system" ? systemTheme() : prefs.theme;
}

export function applyTheme() {
  if (typeof document === "undefined") return;
  const resolved = resolvedTheme();
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themeMode = prefs.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "dark" ? "#0c1512" : "#0f6b4f");
}

function applyAll() {
  setLanguage(prefs.language);
  setFormats({ number_format: prefs.number_format, date_format: prefs.date_format, currency });
  applyTheme();
}

function notify() {
  for (const fn of listeners) {
    try {
      fn(prefs);
    } catch {
      /* listener errors must not break theme switching */
    }
  }
}

export function getPreferences() {
  return { ...prefs };
}

export function getCurrency() {
  return currency;
}

export function applyPreferences(next, { persist = true } = {}) {
  prefs = sanitize(next);
  if (next && typeof next.currency === "string") currency = next.currency;
  applyAll();
  if (persist) writeCache();
  notify();
}

export function setCurrency(next) {
  if (typeof next === "string" && next) {
    currency = next;
    applyAll();
    writeCache();
    notify();
  }
}

export function onPreferencesChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function initPreferences() {
  const cached = readCache();
  if (cached) {
    if (cached.preferences) prefs = sanitize(cached.preferences);
    if (typeof cached.currency === "string" && cached.currency) currency = cached.currency;
  }
  applyAll();
  if (typeof window !== "undefined" && window.matchMedia) {
    mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (prefs.theme === "system") {
        applyTheme();
        notify();
      }
    };
    if (mediaQuery.addEventListener) mediaQuery.addEventListener("change", onChange);
    else if (mediaQuery.addListener) mediaQuery.addListener(onChange);
  }
}

export function currentLanguage() {
  return getLanguage();
}
