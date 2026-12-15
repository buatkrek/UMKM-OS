// Shared UI helpers: escaping, formatting, toasts, view states, insight cards.
import { $, view } from "../state.js";
import { t, hasKey, fmtMoney, fmtNumber, fmtDate } from "../i18n/index.js";
import { icon } from "./icons.js";

export { icon };

export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export { fmtMoney, fmtNumber, fmtDate };

export function initials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000);
}

export function numVal(id) {
  const el = $(id);
  if (!el || el.value === "") return 0;
  return Number(el.value);
}

let toastTimer = null;
export function toast(msg, iconName = "checkCircle") {
  const el = $("toast");
  if (!el) return;
  el.innerHTML = `${icon(iconName)}<span>${esc(msg)}</span>`;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 3000);
}

export function on(id, ev, fn) {
  const el = $(id);
  if (el) el.addEventListener(ev, fn);
}

export function each(sel, ev, fn) {
  document.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, (e) => fn(e, el)));
}

export function uid() {
  if (globalThis.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "c-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
}

export function options(list, selected) {
  return list.map((u) => `<option value="${esc(u)}" ${u === selected ? "selected" : ""}>${esc(u)}</option>`).join("");
}

export function methodIcon(m) {
  if (m === "cash") return "banknote";
  if (m === "qris") return "qr";
  if (m === "transfer") return "transfer";
  if (m === "unpaid") return "clock";
  return "more";
}
export function methodLabel(m) {
  return hasKey(`method.${m}`) ? t(`method.${m}`) : String(m);
}
export function roleLabel(r) {
  return hasKey(`role.${r}`) ? t(`role.${r}`) : String(r);
}

export function pageHead(title, sub = "") {
  return `<div class="page-head">
    <h1 class="page-title">${esc(title)}</h1>
    ${sub ? `<p class="page-sub">${esc(sub)}</p>` : ""}
  </div>`;
}

export function loadingView() {
  view().innerHTML = `<div class="skeleton-wrap" aria-busy="true" aria-label="${esc(t("common.loadingAria"))}">
    <div class="sk sk-hero"></div>
    <div class="sk sk-card"></div>
    <div class="sk sk-card"></div>
  </div>`;
}

export function errorView(err, retry) {
  view().innerHTML = `<div class="card state-card" role="alert">
    <span class="state-ic">${icon("alert")}</span>
    <h3>${esc(t("common.loadErrorTitle"))}</h3>
    <p>${esc(err && err.message ? err.message : t("common.loadErrorText"))}</p>
    <button class="btn primary" type="button" id="retryBtn">${icon("refresh")} ${esc(t("common.retry"))}</button>
  </div>`;
  on("retryBtn", "click", retry);
}

export function emptyState(icName, title, text, actionHtml = "") {
  return `<div class="empty">
    <span class="empty-ic">${icon(icName)}</span>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${actionHtml}
  </div>`;
}

export function homeStat(icName, label, value, sub = "", tone = "", valueClass = "") {
  return `<div class="stat">
    <div class="stat-top"><span class="stat-ic ${tone}">${icon(icName)}</span><span class="stat-label">${esc(label)}</span></div>
    <div class="stat-value num ${valueClass}">${value}</div>
    ${sub ? `<div class="stat-sub">${esc(sub)}</div>` : ""}
  </div>`;
}

const MONEY_PARAMS = new Set([
  "profit", "sales", "cogs", "expenses", "yesterday_profit", "revenue", "this_period", "previous_period",
  "difference", "counted", "expected", "tolerance", "amount", "median", "a", "b", "delta", "operating_expenses",
]);
const PCT_PARAMS = new Set(["pct", "revenue_pct", "margin_a", "margin_b"]);

// Formats insight params for translation templates. Rupiah values follow the business currency.
function insightParams(c) {
  const out = {};
  const raw = c.params || {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === null || v === undefined) out[k] = t("analytics.na");
    else if (MONEY_PARAMS.has(k)) out[k] = fmtMoney(v);
    else if (PCT_PARAMS.has(k)) out[k] = `${fmtNumber(v, { maximumFractionDigits: 1 })}%`;
    else if (k === "date") out[k] = fmtDate(v);
    else if (typeof v === "number") out[k] = fmtNumber(v, { maximumFractionDigits: 2 });
    else out[k] = v;
  }
  if (c.code === "low_stock" && c.data_refs && Array.isArray(c.data_refs.items)) {
    out.items = c.data_refs.items
      .slice(0, 5)
      .map((it) => t("insights.low_stock.item", {
        name: it.name,
        qty: fmtNumber(it.qty, { maximumFractionDigits: 3 }),
        unit: it.unit,
        min: fmtNumber(it.min_stock, { maximumFractionDigits: 3 }),
      }))
      .join("; ");
  }
  if (c.code === "expiring_soon" && c.data_refs && Array.isArray(c.data_refs.lots)) {
    out.items = c.data_refs.lots
      .slice(0, 5)
      .map((l) => t("insights.expiring_soon.item", {
        name: l.name,
        qty: fmtNumber(l.qty, { maximumFractionDigits: 3 }),
        unit: l.unit,
        days: l.days_left,
      }))
      .join("; ");
  }
  return out;
}

export function insightText(c) {
  const hasTitle = c.code && hasKey(`insights.${c.code}.title`) && hasKey(`insights.${c.code}.body`);
  const params = insightParams(c);
  const title = hasTitle ? t(`insights.${c.code}.title`, params) : c.title;
  const body = hasTitle ? t(`insights.${c.code}.body`, params) : c.body;
  const action = c.action_code && hasKey(`insights.action.${c.action_code}`) ? t(`insights.action.${c.action_code}`, params) : c.suggested_action;
  return { title, body, action };
}

export function insightCard(c) {
  const sev = c.severity === "alert" ? "alert" : c.severity === "warning" ? "warning" : "info";
  const ic = sev === "alert" ? "alert" : sev === "warning" ? "info" : "sparkles";
  const { title, body, action } = insightText(c);
  return `<div class="card insight ${sev}">
    <span class="insight-ic">${icon(ic)}</span>
    <div class="insight-main">
      <h3>${esc(title)}</h3>
      <p>${esc(body)}</p>
      ${action ? `<div class="action">${icon("arrowRight")}<span>${esc(action)}</span></div>` : ""}
    </div>
  </div>`;
}
