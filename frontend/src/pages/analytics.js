// Financial analytics: periods (daily...yearly, custom), comparisons, trend charts,
// monthly comparison, daily breakdown, best/worst days, and rule-based insights.
import { S, $, view } from "../state.js";
import { t, fmtMoney, fmtNumber, fmtDate, fmtPct, monthLabel } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import {
  esc, on, each, pageHead, loadingView, errorView, emptyState, insightCard, homeStat, daysBetween, addDays, toast,
} from "../components/ui.js";
import { api, authToken } from "../services/api.js";
import { setActiveNav } from "../shell.js";
import { go } from "../navigation.js";

const PERIODS = ["day", "week", "month", "quarter", "year", "custom"];
const COMPARISONS = ["previous", "year_ago", "custom"];
const MONEY_METRICS = new Set(["revenue", "cogs", "gross_profit", "operating_expenses", "net_profit", "average_transaction", "discount_total", "unpaid_revenue", "cash_revenue"]);
const PCT_METRICS = new Set(["profit_margin_pct", "gross_margin_pct"]);

function fmtMetric(key, value) {
  if (value === null || value === undefined) return t("analytics.na");
  if (MONEY_METRICS.has(key)) return fmtMoney(value);
  if (PCT_METRICS.has(key)) return fmtPct(value);
  return fmtNumber(value, { maximumFractionDigits: 2 });
}

function computeQuery() {
  const a = S.analytics;
  const q = new URLSearchParams();
  q.set("period", a.period);
  if (a.period === "custom") {
    q.set("from", a.from);
    q.set("to", a.to);
  } else if (a.date) {
    q.set("date", a.date);
  }
  q.set("compare", a.compare);
  if (a.compare === "custom") {
    q.set("from_b", a.fromB);
    q.set("to_b", a.toB);
  }
  return q.toString();
}

function readFilters() {
  const a = S.analytics;
  if ($("aDate") && a.period !== "custom") a.date = $("aDate").value || a.date;
  if ($("aFrom")) a.from = $("aFrom").value;
  if ($("aTo")) a.to = $("aTo").value;
  if ($("aFromB")) a.fromB = $("aFromB").value;
  if ($("aToB")) a.toB = $("aToB").value;
  if (a.compare === "custom" && (!a.fromB || !a.toB)) {
    if ($("aFromB") || $("aToB")) {
      // keep empty so validation shows a clear message
    } else {
      a.fromB = a.fromB || a.from || S.me.today;
      a.toB = a.toB || a.to || S.me.today;
    }
  }
  if (a.period === "custom" && (!a.from || !a.to)) {
    a.from = a.from || `${S.me.today.slice(0, 7)}-01`;
    a.to = a.to || S.me.today;
  }
}

function validateFilters() {
  const a = S.analytics;
  if (a.period === "custom") {
    if (!a.from || !a.to) { toastKey("analytics.customRequired"); return false; }
    if (a.from > a.to) { toastKey("analytics.invalidRange"); return false; }
    if (daysBetween(a.from, a.to) + 1 > 366) { toastKey("analytics.invalidRange"); return false; }
  }
  if (a.compare === "custom") {
    if (!a.fromB || !a.toB) { toastKey("analytics.compareCustomRequired"); return false; }
    if (a.fromB > a.toB) { toastKey("analytics.invalidRange"); return false; }
  }
  return true;
}

function toastKey(key) {
  const el = $("toast");
  if (!el) return;
  el.innerHTML = `${icon("alert")}<span>${esc(t(key))}</span>`;
  el.classList.remove("hidden");
  clearTimeout(toastKey._timer);
  toastKey._timer = setTimeout(() => el.classList.add("hidden"), 3000);
}

export function ensureAnalyticsDefaults() {
  const a = S.analytics;
  if (!a.date) a.date = S.me.today;
  if (!a.from) a.from = `${S.me.today.slice(0, 7)}-01`;
  if (!a.to) a.to = S.me.today;
  if (!a.fromB) {
    a.fromB = a.from;
    a.toB = a.to;
  }
}

export async function enterAnalytics(quiet = false) {
  setActiveNav("laporan");
  if (S.me.role !== "owner") {
    view().innerHTML = `<div class="card">${emptyState("lock", t("laporan.forbiddenTitle"), t("laporan.forbiddenText"))}</div>`;
    return;
  }
  ensureAnalyticsDefaults();
  if (!quiet) loadingView();
  if (!validateFilters()) { renderAnalytics(); return; }
  try {
    S.analyticsReport = await api("GET", `/v1/analytics/report?${computeQuery()}`);
    // First report view completes the onboarding checklist step (fire-and-forget).
    api("POST", "/v1/onboarding/event", { event: "report_viewed" }).catch(() => {});
    renderAnalytics();
  } catch (err) {
    errorView(err, () => enterAnalytics());
  }
}

function reportTabs() {
  return `<div class="seg">
    <button type="button" class="seg-btn ${S.laporanTab === "summary" ? "active" : ""}" data-ltab="summary">${icon("chart")}<span>${esc(t("laporan.tabSummary"))}</span></button>
    <button type="button" class="seg-btn ${S.laporanTab === "analytics" ? "active" : ""}" data-ltab="analytics">${icon("trendUp")}<span>${esc(t("laporan.tabAnalytics"))}</span></button>
  </div>`;
}

function bindTabs() {
  each("[data-ltab]", "click", (e, el) => {
    S.laporanTab = el.dataset.ltab;
    go("laporan");
  });
}

function filterCard() {
  const a = S.analytics;
  return `<div class="card filter-card">
    <div class="filter-row">
      <span class="label-text">${esc(t("analytics.periodLabel"))}</span>
      <div class="chip-row" role="group" aria-label="${esc(t("analytics.periodLabel"))}">
        ${PERIODS.map((p) => `<button type="button" class="chip-btn ${a.period === p ? "active" : ""}" data-aperiod="${p}" aria-pressed="${a.period === p}">${esc(t(`analytics.period.${p}`))}</button>`).join("")}
      </div>
    </div>
    <div class="filter-row">
      <span class="label-text">${esc(t("analytics.compareLabel"))}</span>
      <div class="chip-row" role="group" aria-label="${esc(t("analytics.compareLabel"))}">
        ${COMPARISONS.map((c) => `<button type="button" class="chip-btn ${a.compare === c ? "active" : ""}" data-acompare="${c}" aria-pressed="${a.compare === c}">${esc(t(`analytics.compare.${c}`))}</button>`).join("")}
      </div>
    </div>
    ${a.period === "custom" ? `
      <div class="grid2">
        <label>${esc(t("analytics.from"))} <input id="aFrom" type="date" value="${esc(a.from)}"></label>
        <label>${esc(t("analytics.to"))} <input id="aTo" type="date" value="${esc(a.to)}"></label>
      </div>` : `
      <label>${esc(t("analytics.date"))} <input id="aDate" type="date" value="${esc(a.date || S.me.today)}" max="${esc(S.me.today)}"></label>`}
    ${a.compare === "custom" ? `
      <div class="grid2">
        <label>${esc(t("analytics.fromB"))} <input id="aFromB" type="date" value="${esc(a.fromB)}"></label>
        <label>${esc(t("analytics.toB"))} <input id="aToB" type="date" value="${esc(a.toB)}"></label>
      </div>` : ""}
    <button class="btn primary block" type="button" data-aapply="1">${icon("trendUp")} ${esc(t("analytics.apply"))}</button>
  </div>`;
}

function periodLine(label, range, partial) {
  const days = range.days || daysBetween(range.from, range.to) + 1;
  return `<div class="period-line">
    <span class="period-name">${esc(label)}</span>
    <span class="period-range num">${esc(fmtDate(range.from))} – ${esc(fmtDate(range.to))}</span>
    <span class="badge muted">${esc(t("analytics.daysCount", { days }))}</span>
    ${partial ? `<span class="badge blue">${esc(t("analytics.partialBadge", { days }))}</span>` : ""}
  </div>`;
}

function changeBadge(entry, { money = false, isMargin = false } = {}) {
  if (!entry) return "";
  let text;
  let tone = "muted";
  if (isMargin) {
    if (entry.delta_pp === null || entry.delta_pp === undefined) text = t("analytics.na");
    else {
      const up = entry.delta_pp > 0;
      text = entry.delta_pp === 0 ? t("analytics.changeFlat") : `${up ? "▲" : "▼"} ${esc(t("analytics.points", { delta: fmtNumber(Math.abs(entry.delta_pp), { maximumFractionDigits: 1 }) }))}`;
      tone = entry.delta_pp >= 0 ? "ok" : "bad";
    }
  } else if (entry.direction === "flat") {
    text = t("analytics.changeFlat");
  } else if (entry.pct === null || entry.pct === undefined) {
    const delta = money ? fmtMoney(Math.abs(entry.delta)) : fmtNumber(Math.abs(entry.delta), { maximumFractionDigits: 2 });
    const sign = entry.direction === "up" ? "+" : "−";
    text = `${sign}${delta}`;
    tone = entry.direction === "up" ? "ok" : "bad";
  } else {
    text = entry.direction === "up" ? t("analytics.changeUp", { pct: Math.abs(entry.pct) }) : t("analytics.changeDown", { pct: Math.abs(entry.pct) });
    tone = entry.direction === "up" ? "ok" : "bad";
  }
  return `<span class="badge ${tone}">${text}</span>`;
}

function compareBars(label, a, b, money = true) {
  const max = Math.max(Math.abs(a), Math.abs(b), 1);
  const wa = Math.max(2, Math.round((Math.abs(a) / max) * 100));
  const wb = Math.max(2, Math.round((Math.abs(b) / max) * 100));
  const f = (v) => (money ? fmtMoney(v) : fmtNumber(v, { maximumFractionDigits: 2 }));
  return `<div class="compare-row">
    <div class="compare-top"><span class="compare-name">${esc(label)}</span></div>
    <div class="compare-bar"><span class="compare-k">A</span><span class="compare-track"><span class="compare-fill a" style="width:${wa}%"></span></span><span class="compare-v num">${esc(f(a))}</span></div>
    <div class="compare-bar"><span class="compare-k">B</span><span class="compare-track"><span class="compare-fill b" style="width:${wb}%"></span></span><span class="compare-v num">${esc(f(b))}</span></div>
  </div>`;
}

function comparisonCard(r) {
  const b = r.comparison_summary;
  const c = r.changes;
  if (!b || !c) {
    return `<div class="card"><div class="card-head"><h3>${icon("trendUp")} ${esc(t("analytics.comparisonTitle"))}</h3></div><p class="field-hint">${icon("info")}<span>${esc(t("analytics.noComparison"))}</span></p></div>`;
  }
  const rows = [
    ["revenue", "analytics.revenue", { money: true }],
    ["net_profit", "analytics.netProfit", { money: true }],
    ["gross_profit", "analytics.grossProfit", { money: true }],
    ["cogs", "analytics.cogs", { money: true }],
    ["operating_expenses", "analytics.operatingExpenses", { money: true }],
    ["profit_margin_pct", "analytics.profitMargin", { isMargin: true }],
    ["transaction_count", "analytics.transactions", {}],
  ];
  return `<div class="card">
    <div class="card-head"><h3>${icon("trendUp")} ${esc(t("analytics.comparisonTitle"))}</h3></div>
    <div class="vs-line num">${esc(t("analytics.vs", { a: `${fmtDate(r.period_a.from)} – ${fmtDate(r.period_a.to)}`, b: `${fmtDate(r.period_b.from)} – ${fmtDate(r.period_b.to)}` }))}</div>
    <div class="compare-bars">
      ${compareBars(t("analytics.revenue"), b.revenue === undefined ? 0 : r.summary.revenue, b.revenue, true)}
      ${compareBars(t("analytics.netProfit"), r.summary.net_profit, b.net_profit, true)}
    </div>
    <div class="change-list">
      ${rows.map(([key, labelKey, opts]) => {
        const entry = c[key];
        if (!entry) return "";
        const aVal = key === "profit_margin_pct" ? entry.a : entry.a;
        const bVal = key === "profit_margin_pct" ? entry.b : entry.b;
        return `<div class="change-row">
          <div class="change-main">
            <div class="change-label">${esc(t(labelKey))}</div>
            <div class="change-values num"><span class="change-a">${esc(fmtMetric(key, aVal))}</span><span class="change-arrow">vs</span><span class="change-b">${esc(fmtMetric(key, bVal))}</span></div>
          </div>
          <div class="change-side">${changeBadge(entry, opts)}</div>
        </div>`;
      }).join("")}
    </div>
  </div>`;
}

function dailyTrendChart(r) {
  const days = r.by_day || [];
  const dense = days.length > 62;
  const max = Math.max(1, ...days.map((d) => Math.max(d.revenue, Math.abs(d.net_profit))));
  const step = days.length > 31 ? 5 : 1;
  return `<div class="card">
    <div class="card-head">
      <h3>${esc(t("analytics.trendTitle"))}</h3>
      <div class="legend"><span class="legend-item"><span class="dot rev"></span>${esc(t("analytics.trendLegendRevenue"))}</span>${dense ? "" : `<span class="legend-item"><span class="dot prof"></span>${esc(t("analytics.trendLegendProfit"))}</span>`}</div>
    </div>
    <div class="vchart vpair ${days.length > 14 ? "dense" : ""} ${dense ? "xlong" : ""}" role="img" aria-label="${esc(t("analytics.trendTitle"))}">
      ${days.map((d, i) => {
        const hRev = d.revenue > 0 ? Math.max(3, Math.round((d.revenue / max) * 100)) : 1;
        const hProf = Math.abs(d.net_profit) > 0 ? Math.max(3, Math.round((Math.abs(d.net_profit) / max) * 100)) : 1;
        const showLabel = days.length <= 10 || i === 0 || i === days.length - 1 || i % step === 0;
        return `<div class="vcol" title="${esc(`${fmtDate(d.date)}: ${fmtMoney(d.revenue)} / ${fmtMoney(d.net_profit)}`)}">
          <div class="vbar-wrap">
            <span class="vbar ${d.revenue > 0 ? "" : "zero"}" style="height:${hRev}%"></span>
            <span class="vbar thin ${d.net_profit < 0 ? "neg" : d.net_profit > 0 ? "" : "zero"}" style="height:${hProf}%"></span>
          </div>
          <span class="vlabel">${showLabel ? Number(d.date.slice(8, 10)) : ""}</span>
        </div>`;
      }).join("")}
    </div>
    <p class="field-hint" style="margin-top:6px">${icon("info")}<span>${esc(t(dense ? "analytics.trendDenseHint" : "analytics.trendHint"))}</span></p>
  </div>`;
}

function monthlyChart(r) {
  const rows = r.monthly_comparison || [];
  if (rows.length < 2) return "";
  const max = Math.max(1, ...rows.flatMap((m) => [m.a ? m.a.revenue : 0, m.b ? m.b.revenue : 0]));
  return `<div class="card">
    <div class="card-head">
      <h3>${esc(t("analytics.monthlyTitle"))}</h3>
      <div class="legend"><span class="legend-item"><span class="dot rev"></span>${esc(t("analytics.monthlyLegendA"))}</span>${r.period_b ? `<span class="legend-item"><span class="dot comp"></span>${esc(t("analytics.monthlyLegendB"))}</span>` : ""}</div>
    </div>
    <div class="mchart ${rows.length > 6 ? "dense" : ""}" role="img" aria-label="${esc(t("analytics.monthlyTitle"))}">
      ${rows.map((m) => {
        const aRev = m.a ? m.a.revenue : 0;
        const bRev = m.b ? m.b.revenue : 0;
        const ha = aRev > 0 ? Math.max(3, Math.round((aRev / max) * 100)) : 1;
        const hb = bRev > 0 ? Math.max(3, Math.round((bRev / max) * 100)) : 1;
        const key = m.month_a || m.month_b;
        const tip = m.a && m.b
          ? `${monthLabel(m.month_a)} vs ${monthLabel(m.month_b)}: ${fmtMoney(aRev)} vs ${fmtMoney(bRev)}`
          : m.a ? `${monthLabel(m.month_a)}: ${fmtMoney(aRev)}` : `${monthLabel(m.month_b)}: ${fmtMoney(bRev)}`;
        return `<div class="mcol" title="${esc(tip)}">
          <div class="mbar-wrap">
            <span class="vbar ${aRev > 0 ? "" : "zero"}" style="height:${ha}%"></span>
            <span class="vbar comp ${bRev > 0 ? "" : "zero"}" style="height:${hb}%"></span>
          </div>
          <span class="vlabel">${esc((key || "").slice(5, 7))}</span>
        </div>`;
      }).join("")}
    </div>
    <div class="mchart-legend tiny muted num">${rows.map((m) => `<span>${esc(monthLabel(m.month_a || m.month_b).split(" ")[0])} ${m.a && m.b ? `${fmtNumber(m.a.net_profit / 1000, { maximumFractionDigits: 0 })}k / ${fmtNumber(m.b.net_profit / 1000, { maximumFractionDigits: 0 })}k` : ""}</span>`).join("")}</div>
    <p class="field-hint" style="margin-top:6px">${icon("info")}<span>${esc(t("analytics.monthlyHint"))}</span></p>
  </div>`;
}

function dayCards(r) {
  if (!r.best_day && !r.worst_day) return "";
  const card = (label, d, tone, ic) => d ? `<div class="mini-card ${tone}">
      <div class="mini-top"><span class="mini-ic">${icon(ic)}</span><span class="mini-label">${esc(label)}</span></div>
      <div class="mini-value num">${fmtMoney(d.net_profit)}</div>
      <div class="mini-sub num">${esc(t("analytics.dayValue", { date: fmtDate(d.date), amount: `${d.transactions} trx` }))}</div>
    </div>` : "";
  return `<div class="mini-grid">${card(t("analytics.bestDay"), r.best_day, "ok", "trendUp")}${card(t("analytics.worstDay"), r.worst_day, "warn", "trendDown")}</div>`;
}

function dailyTable(r) {
  const dataDays = (r.by_day || []).filter((d) => d.has_data);
  if (!dataDays.length) {
    return `<div class="card"><div class="card-head"><h3>${esc(t("analytics.dailyTitle"))}</h3></div>${emptyState("calendar", t("analytics.dailyTitle"), t("analytics.dailyEmpty"))}</div>`;
  }
  const showAll = S.analytics.showAllDays || dataDays.length <= 10;
  const shown = showAll ? dataDays : dataDays.slice(0, 10);
  return `<div class="card">
    <div class="card-head"><h3>${esc(t("analytics.dailyTitle"))}</h3><span class="sec-hint">${esc(t("analytics.dailyHint"))}</span></div>
    <div class="data-table">
      <div class="data-row head"><span>${esc(t("analytics.colDate"))}</span><span>${esc(t("analytics.colTransactions"))}</span><span>${esc(t("analytics.colRevenue"))}</span><span>${esc(t("analytics.colNetProfit"))}</span></div>
      ${shown.map((d) => `<div class="data-row">
        <span class="num">${esc(fmtDate(d.date))}</span>
        <span class="num">${fmtNumber(d.transactions)}</span>
        <span class="num">${fmtMoney(d.revenue)}</span>
        <span class="num ${d.net_profit < 0 ? "amount-neg" : d.net_profit > 0 ? "amount-pos" : ""}">${fmtMoney(d.net_profit)}</span>
      </div>`).join("")}
    </div>
    ${dataDays.length > 10 ? `<button class="btn soft block small" type="button" data-ashowdays="1" style="margin-top:10px">${esc(t(showAll ? "analytics.showTopDays" : "analytics.showAllDays", { n: dataDays.length }))}</button>` : ""}
  </div>`;
}

function topProductsCard(r) {
  const top = (r.top_products || []).slice(0, 5);
  const max = Math.max(1, ...top.map((p) => Math.abs(p.gross_profit)));
  return `<div class="card">
    <div class="card-head"><h3>${esc(t("analytics.topProductsTitle"))}</h3><span class="sec-hint">${esc(t("analytics.grossProfitHint"))}</span></div>
    ${top.length ? top.map((p, i) => `<div class="hbar-row">
      <div class="hbar-top"><span class="hbar-name">${i + 1}. ${esc(p.name)}</span><span class="hbar-val num">${fmtMoney(p.gross_profit)}</span></div>
      <div class="hbar-track"><span class="hbar-fill" style="width:${Math.max(4, Math.round((Math.abs(p.gross_profit) / max) * 100))}%"></span></div>
      <div class="tiny muted num">${esc(t("laporan.topProductSub", { qty: p.qty_sold, revenue: fmtMoney(p.revenue) }))}</div>
    </div>`).join("") : emptyState("chart", t("laporan.topEmptyTitle"), t("laporan.topEmptyText"))}
  </div>`;
}

// Downloads the Excel workbook built by the backend for the exact filters currently applied.
async function exportExcel() {
  readFilters();
  if (!validateFilters()) { renderAnalytics(); return; }
  const btn = $("aExport");
  const original = btn ? btn.innerHTML : "";
  try {
    if (btn) { btn.disabled = true; btn.textContent = t("analytics.exporting"); }
    const res = await fetch(`/v1/analytics/export.xlsx?${computeQuery()}`, { headers: { Authorization: `Bearer ${authToken()}` } });
    if (!res.ok) {
      let msg = t("analytics.exportFailed");
      try {
        const data = await res.json();
        if (data && data.error && data.error.message) msg = data.error.message;
      } catch { /* keep the generic message */ }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const cd = res.headers.get("content-disposition") || "";
    const match = /filename="?([^";]+)"?/i.exec(cd);
    const pa = S.analyticsReport ? S.analyticsReport.period_a : null;
    const filename = match ? match[1] : `UMKM-OS-Analytics-${pa ? pa.from : "export"}-to-${pa ? pa.to : ""}.xlsx`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(t("analytics.exportedToast", { file: filename }));
  } catch (err) {
    toast(err.message || t("analytics.exportFailed"));
  } finally {
    if (btn && $("aExport") === btn) { btn.disabled = false; btn.innerHTML = original; }
  }
}

function exportCard() {
  const r = S.analyticsReport;
  const range = r ? `${fmtDate(r.period_a.from)} – ${fmtDate(r.period_a.to)}` : "";
  const comp = r && r.period_b ? t("analytics.exportCompare", { from: fmtDate(r.period_b.from), to: fmtDate(r.period_b.to) }) : "";
  return `<div class="card export-card">
    <div class="export-row">
      <div class="export-text">
        <div class="list-title">${icon("download")} ${esc(t("analytics.exportTitle"))}</div>
        <div class="list-sub">${esc(t("analytics.exportHint", { range }))}${esc(comp)}</div>
      </div>
      <button class="btn primary" id="aExport" type="button">${icon("download")} ${esc(t("analytics.exportExcel"))}</button>
    </div>
  </div>`;
}

function renderAnalytics() {
  const r = S.analyticsReport;
  if (!r) return;
  const a = r.summary;
  const partialA = r.period_a.to === S.me.today && r.period_a.days > 1;
  const metrics = [
    ["coins", "analytics.revenue", "revenue", fmtMoney(a.revenue), "", ""],
    ["box", "analytics.cogs", "cogs", fmtMoney(a.cogs), "", ""],
    ["trendUp", "analytics.grossProfit", "gross_profit", fmtMoney(a.gross_profit), "", ""],
    ["wallet", "analytics.operatingExpenses", "operating_expenses", fmtMoney(a.operating_expenses), "", "amber"],
    ["banknote", "analytics.netProfit", "net_profit", fmtMoney(a.net_profit), "", a.net_profit < 0 ? "red" : "blue"],
    ["chart", "analytics.profitMargin", "profit_margin_pct", fmtPct(a.profit_margin_pct), "", ""],
    ["receipt", "analytics.transactions", "transaction_count", fmtNumber(a.transaction_count), "", ""],
    ["scale", "analytics.avgTransaction", "average_transaction", fmtMoney(a.average_transaction), "", ""],
  ];
  view().innerHTML = `
    ${pageHead(t("laporan.title"), t("laporan.sub", { from: fmtDate(r.period_a.from), to: fmtDate(r.period_a.to) }))}
    ${reportTabs()}
    ${filterCard()}
    ${exportCard()}
    <div class="card period-card">
      ${periodLine(t("analytics.periodA"), r.period_a, partialA)}
      ${r.period_b ? periodLine(t("analytics.periodB"), r.period_b, false) : ""}
    </div>
    <div class="report-grid">
    <div class="report-main">
    <div class="card hero">
      <div class="hero-top">
        <span class="hero-label">${icon("trendUp")} ${esc(t("analytics.netProfit"))} · ${esc(t("analytics.periodA"))}</span>
        ${r.changes ? changeBadge(r.changes.net_profit, { money: true }) : ""}
      </div>
      <div class="hero-value num">${fmtMoney(a.net_profit)}</div>
      <div class="hero-split">
        <div class="hero-item"><span class="hero-k">${esc(t("analytics.revenue"))}</span><span class="hero-v num">${fmtMoney(a.revenue)}</span></div>
        <div class="hero-item"><span class="hero-k">${esc(t("analytics.cogs"))}</span><span class="hero-v num">${fmtMoney(a.cogs)}</span></div>
        <div class="hero-item"><span class="hero-k">${esc(t("analytics.operatingExpenses"))}</span><span class="hero-v num">${fmtMoney(a.operating_expenses)}</span></div>
      </div>
    </div>
    <div class="stat-grid">
      ${metrics.slice(0, 4).map(([ic, key, metricKey, val, sub, tone]) => homeStat(ic, t(key), val, sub, tone)).join("")}
    </div>
    <div class="stat-grid" style="margin-top:10px">
      ${metrics.slice(4).map(([ic, key, metricKey, val, sub, tone]) => homeStat(ic, t(key), val, sub, tone)).join("")}
    </div>
    <div class="card">
      <div class="card-head"><h3>${esc(t("analytics.dailyBreakdownMeta"))}</h3></div>
      <div class="kv"><span class="k">${esc(t("analytics.discounts"))}</span><span class="v num">${fmtMoney(a.discount_total)}</span></div>
      <div class="kv"><span class="k">${esc(t("analytics.cashRevenue"))}</span><span class="v num">${fmtMoney(a.cash_revenue)}</span></div>
      <div class="kv"><span class="k">${esc(t("analytics.unpaidRevenue"))}</span><span class="v num">${fmtMoney(a.unpaid_revenue)}</span></div>
      <div class="kv"><span class="k">${esc(t("analytics.itemsSold"))}</span><span class="v num">${fmtNumber(a.items_sold, { maximumFractionDigits: 3 })}</span></div>
      <div class="kv"><span class="k">${esc(t("analytics.voided"))}</span><span class="v num">${fmtNumber(a.voided_count)}</span></div>
    </div>
    ${comparisonCard(r)}
    ${dailyTrendChart(r)}
    ${dailyTable(r)}
    </div>
    <div class="report-side">
    ${monthlyChart(r)}
    ${dayCards(r)}
    ${topProductsCard(r)}
    <div class="sec-head"><h2 class="sec-title">${esc(t("analytics.insightsTitle"))}</h2></div>
    ${(r.insights || []).map(insightCard).join("") || `<div class="card">${emptyState("sparkles", t("laporan.noInsightsTitle"), t("laporan.noInsightsText"))}</div>`}
    <div class="card">
      <div class="card-head"><h3>${icon("info")} ${esc(t("analytics.formulaTitle"))}</h3></div>
      <p class="field-hint"><span>${esc(t("analytics.formulaText"))}</span></p>
    </div>
    </div>
    </div>`;

  bindTabs();
  each("[data-aperiod]", "click", (e, el) => {
    readFilters();
    S.analytics.period = el.dataset.aperiod;
    if (S.analytics.period === "custom") {
      const rp = S.analyticsReport ? S.analyticsReport.period_a : null;
      if (!S.analytics.from) S.analytics.from = rp ? rp.from : `${S.me.today.slice(0, 7)}-01`;
      if (!S.analytics.to) S.analytics.to = rp ? rp.to : S.me.today;
    }
    S.analytics.showAllDays = false;
    if (!validateFilters()) { renderAnalytics(); return; }
    enterAnalytics();
  });
  each("[data-acompare]", "click", (e, el) => {
    readFilters();
    S.analytics.compare = el.dataset.acompare;
    if (S.analytics.compare === "custom" && (!S.analytics.fromB || !S.analytics.toB)) {
      const rp = S.analyticsReport ? S.analyticsReport.period_a : null;
      S.analytics.fromB = rp ? rp.from : S.analytics.from;
      S.analytics.toB = rp ? rp.to : S.analytics.to;
    }
    if (!validateFilters()) { renderAnalytics(); return; }
    enterAnalytics();
  });
  on("aDate", "change", () => { readFilters(); enterAnalytics(); });
  each("[data-aapply]", "click", () => {
    readFilters();
    if (!validateFilters()) { renderAnalytics(); return; }
    S.analytics.showAllDays = false;
    enterAnalytics();
  });
  on("aExport", "click", () => { exportExcel(); });
  each("[data-ashowdays]", "click", () => {
    readFilters();
    S.analytics.showAllDays = !S.analytics.showAllDays;
    renderAnalytics();
  });
}
