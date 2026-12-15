// Central translation and locale formatting for the frontend.
// To add a language: create i18n/<code>.js with the same keys, register it in DICTS.
import id from "./id.js";
import en from "./en.js";

export const DICTS = { id, en };
export const SUPPORTED_LANGUAGES = Object.keys(DICTS);

let language = "id";
let numberFormat = "id-ID";
let dateFormat = "DD MMM YYYY";
let currency = "IDR";

export function setLanguage(lang) {
  if (DICTS[lang]) language = lang;
  if (typeof document !== "undefined") document.documentElement.lang = language;
}

export function getLanguage() {
  return language;
}

export function setFormats(formats = {}) {
  if (formats.number_format) numberFormat = formats.number_format;
  if (formats.date_format) dateFormat = formats.date_format;
  if (formats.currency) currency = formats.currency;
}

export function getFormats() {
  return { language, number_format: numberFormat, date_format: dateFormat, currency };
}

export function hasKey(key) {
  return Object.prototype.hasOwnProperty.call(DICTS[language], key);
}

export function hasKeyInBoth(key) {
  return SUPPORTED_LANGUAGES.every((code) => Object.prototype.hasOwnProperty.call(DICTS[code], key));
}

export function t(key, params = {}) {
  const dict = DICTS[language] || DICTS.id;
  const raw = dict[key] !== undefined ? dict[key] : DICTS.id[key] !== undefined ? DICTS.id[key] : key;
  return String(raw).replace(/\{(\w+)\}/g, (match, name) => (params[name] !== undefined && params[name] !== null ? String(params[name]) : match));
}

export function fmtNumber(n, opts = {}) {
  const value = Number(n);
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat(numberFormat, opts).format(value);
}

// Money always follows the business currency (IDR). Interface language never changes the currency.
export function fmtMoney(n) {
  const value = Number(n) || 0;
  const abs = Math.abs(Math.round(value));
  return `${value < 0 ? "−" : ""}${currency} ${fmtNumber(abs)}`;
}

export function fmtPct(value, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return t("analytics.na");
  const num = Number(value);
  return `${fmtNumber(num, { maximumFractionDigits: digits })}%`;
}

function monthShort(monthIndex) {
  const locale = language === "en" ? "en-US" : "id-ID";
  return new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, monthIndex, 15)));
}

export function monthLabel(monthKey) {
  const [y, m] = String(monthKey).split("-").map(Number);
  if (!y || !m) return String(monthKey);
  return `${monthShort(m - 1)} ${y}`;
}

export function fmtDate(iso) {
  if (!iso) return "-";
  const s = String(iso).slice(0, 10);
  const [y, m, d] = s.split("-");
  if (!y || !m || !d) return String(iso);
  if (dateFormat === "DD/MM/YYYY") return `${d}/${m}/${y}`;
  if (dateFormat === "YYYY-MM-DD") return s;
  return `${Number(d)} ${monthShort(Number(m) - 1)} ${y}`;
}

export function fmtDateTime(iso) {
  if (!iso) return "-";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso);
  const locale = language === "en" ? "en-US" : "id-ID";
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false }).format(dt);
  return `${fmtDate(dt.toISOString().slice(0, 10))} ${time}`;
}
