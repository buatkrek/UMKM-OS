// Laporan: 7/30-day summary, charts, CSV export, insights, dead stock, Copilot, simulator.
// The Analytics tab is handled by pages/analytics.js.
import { S, $, view } from "../state.js";
import { t, getLanguage, fmtMoney, fmtDate, fmtNumber } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import {
  esc, on, each, pageHead, loadingView, errorView, emptyState, insightCard, homeStat, addDays, numVal, toast,
} from "../components/ui.js";
import { api, authToken } from "../services/api.js";
import { setActiveNav } from "../shell.js";
import { go } from "../navigation.js";
import { enterAnalytics, ensureAnalyticsDefaults } from "./analytics.js";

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

export async function enterLaporan() {
  setActiveNav("laporan");
  if (S.me.role !== "owner") {
    view().innerHTML = `<div class="card">${emptyState("lock", t("laporan.forbiddenTitle"), t("laporan.forbiddenText"))}</div>`;
    return;
  }
  if (S.laporanTab === "analytics") return enterAnalytics();
  loadingView();
  try {
    const to = S.me.today;
    const from = addDays(to, -(S.period - 1));
    const [report, ins, ds] = await Promise.all([
      api("GET", `/v1/reports/summary?from=${from}&to=${to}`),
      api("GET", "/v1/insights"),
      api("GET", "/v1/insights/dead-stock"),
    ]);
    S.report = { ...report, from, to };
    S.insights = ins.cards || [];
    S.deadStock = ds;
    // First report view completes the onboarding checklist step (fire-and-forget).
    api("POST", "/v1/onboarding/event", { event: "report_viewed" }).catch(() => {});
    renderLaporanSummary();
  } catch (err) {
    errorView(err, enterLaporan);
  }
}

function salesChart(r) {
  const rows = [];
  const byDate = new Map();
  (r.by_day || []).forEach((d) => byDate.set(d.date, d));
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
    const rec = byDate.get(d) || {};
    rows.push({ date: d, sales: Number(rec.sales) || 0 });
  }
  const max = Math.max(1, ...rows.map((x) => x.sales));
  const step = S.period === 7 ? 1 : 5;
  return `<div class="card">
    <div class="card-head"><h3>${esc(t("laporan.dailySales"))}</h3><span class="sec-hint">${esc(t("laporan.lastNDays", { n: S.period }))}</span></div>
    <div class="vchart ${S.period > 7 ? "dense" : ""}" role="img" aria-label="${esc(t("laporan.chartAria"))}">
      ${rows.map((x, i) => {
        const pct = x.sales > 0 ? Math.max(5, Math.round((x.sales / max) * 100)) : 2;
        const showLabel = S.period === 7 || i === 0 || i === rows.length - 1 || i % step === 0;
        return `<div class="vcol" title="${esc(t("laporan.chartTip", { date: fmtDate(x.date), amount: fmtMoney(x.sales) }))}">
          <div class="vbar-wrap"><span class="vbar ${x.sales > 0 ? "" : "zero"}" style="height:${pct}%"></span></div>
          <span class="vlabel">${showLabel ? Number(x.date.slice(8, 10)) : ""}</span>
        </div>`;
      }).join("")}
    </div>
    <p class="field-hint" style="margin-top:6px">${icon("info")}<span>${esc(t("laporan.chartHint"))}</span></p>
  </div>`;
}

function deadSuggestion(item) {
  return t(`deadStock.suggest.${item.type}`);
}

function renderLaporanSummary() {
  const r = S.report;
  const s = r.summary;
  const sim = S.simInputs || { price_change_pct: 0, volume_change_pct: 0, ingredient_cost_change_pct: 0, discount_pct: 0 };
  const ds = S.deadStock || { slow_moving_products: [], expiring_lots: [], slow_ingredients: [] };
  const top = r.top_products.slice(0, 5);
  const maxTopProfit = Math.max(1, ...top.map((p) => Math.abs(p.gross_profit)));
  const expCats = r.expenses_by_category || [];
  const maxExp = Math.max(1, ...expCats.map((c) => c.total));
  const expSum = expCats.reduce((n, c) => n + c.total, 0);
  const hasDead = ds.expiring_lots.length || ds.slow_moving_products.length || ds.slow_ingredients.length;

  view().innerHTML = `
    ${pageHead(t("laporan.title"), t("laporan.sub", { from: fmtDate(r.from), to: fmtDate(r.to) }))}
    ${reportTabs()}
    <div class="seg">
      <button type="button" class="seg-btn ${S.period === 7 ? "active" : ""}" data-period="7">${icon("calendar")}<span>${esc(t("laporan.period7"))}</span></button>
      <button type="button" class="seg-btn ${S.period === 30 ? "active" : ""}" data-period="30">${icon("calendar")}<span>${esc(t("laporan.period30"))}</span></button>
    </div>
    <div class="report-grid">
    <div class="report-main">
    <div class="card hero">
      <div class="hero-top"><span class="hero-label">${icon("trendUp")} ${esc(t("laporan.hero"))}</span></div>
      <div class="hero-value num">${fmtMoney(s.estimated_profit)}</div>
      <div class="hero-split">
        <div class="hero-item"><span class="hero-k">${esc(t("laporan.sales"))}</span><span class="hero-v num">${fmtMoney(s.sales_total)}</span></div>
        <div class="hero-item"><span class="hero-k">${esc(t("laporan.cogs"))}</span><span class="hero-v num">${fmtMoney(s.cogs_total)}</span></div>
        <div class="hero-item"><span class="hero-k">${esc(t("laporan.expenses"))}</span><span class="hero-v num">${fmtMoney(s.expenses_total)}</span></div>
      </div>
    </div>
    <div class="stat-grid">
      ${homeStat("coins", t("laporan.grossProfit"), fmtMoney(s.gross_profit))}
      ${homeStat("receipt", t("laporan.transactions"), String(s.transaction_count), t("laporan.transactionsSub"))}
      ${homeStat("banknote", t("laporan.cashSales"), fmtMoney(s.cash_sales), t("laporan.cashSub"), "blue")}
      ${homeStat("clock", t("laporan.unpaid"), fmtMoney(s.unpaid_total), t("laporan.unpaidSub"), "amber")}
    </div>
    <p class="field-hint" style="margin-top:10px">${icon("info")}<span>${esc(t("profitNote"))}</span></p>

    ${salesChart(r)}

    <div class="card">
      <div class="card-head"><h3>${esc(t("laporan.topProducts"))}</h3><span class="sec-hint">${esc(t("laporan.grossProfitHint"))}</span></div>
      ${top.length ? top.map((p, i) => `
        <div class="hbar-row">
          <div class="hbar-top">
            <span class="hbar-name">${i + 1}. ${esc(p.name)}</span>
            <span class="hbar-val num">${fmtMoney(p.gross_profit)}</span>
          </div>
          <div class="hbar-track"><span class="hbar-fill" style="width:${Math.max(4, Math.round((Math.abs(p.gross_profit) / maxTopProfit) * 100))}%"></span></div>
          <div class="tiny muted num">${esc(t("laporan.topProductSub", { qty: p.qty_sold, revenue: fmtMoney(p.revenue) }))}</div>
        </div>`).join("") : emptyState("chart", t("laporan.topEmptyTitle"), t("laporan.topEmptyText"))}
    </div>

    <div class="card">
      <div class="card-head"><h3>${esc(t("laporan.expByCat"))}</h3>${expCats.length ? `<span class="sec-hint num">${fmtMoney(expSum)}</span>` : ""}</div>
      ${expCats.length ? expCats.map((c) => {
        const share = expSum > 0 ? Math.round((c.total / expSum) * 100) : 0;
        return `<div class="hbar-row">
          <div class="hbar-top"><span class="hbar-name">${esc(c.category)}</span><span class="hbar-val num">${fmtMoney(c.total)}</span></div>
          <div class="hbar-track"><span class="hbar-fill amber" style="width:${Math.max(4, Math.round((c.total / maxExp) * 100))}%"></span></div>
          <div class="tiny muted num">${esc(t("laporan.expShare", { share }))}</div>
        </div>`;
      }).join("") : emptyState("wallet", t("laporan.expEmptyTitle"), t("laporan.expEmptyText"))}
    </div>

    <div class="card">
      <div class="card-head"><h3>${esc(t("laporan.export"))}</h3><span class="sec-hint">${esc(t("laporan.exportHint"))}</span></div>
      <div class="btn-row">
        <button class="btn small soft" type="button" data-csv="sales">${icon("download")} ${esc(t("laporan.exportSales"))}</button>
        <button class="btn small soft" type="button" data-csv="expenses">${icon("download")} ${esc(t("laporan.exportExpenses"))}</button>
        <button class="btn small soft" type="button" data-csv="products">${icon("download")} ${esc(t("laporan.exportProducts"))}</button>
      </div>
    </div>
    </div>
    <div class="report-side">

    <div class="sec-head"><h2 class="sec-title">${esc(t("laporan.attention"))}</h2></div>
    ${S.insights.slice(0, 4).map(insightCard).join("") || `<div class="card">${emptyState("sparkles", t("laporan.noInsightsTitle"), t("laporan.noInsightsText"))}</div>`}

    <div class="card">
      <div class="card-head"><h3>${esc(t("laporan.deadStockTitle"))}</h3></div>
      ${hasDead ? `
        ${ds.expiring_lots.map((l) => `<div class="list-row">
          <span class="avatar sm amber">${icon("clock")}</span>
          <div class="list-main">
            <div class="list-title">${esc(t("laporan.deadLotTitle", { name: l.name, qty: l.qty, unit: l.unit }))}</div>
            <div class="list-sub">${esc(t("laporan.deadLot", { date: fmtDate(l.expires_at), days: l.days_left, value: fmtMoney(l.value_at_risk) }))}</div>
            <div class="list-sub">${esc(deadSuggestion(l))}</div>
          </div>
        </div>`).join("")}
        ${ds.slow_moving_products.slice(0, 5).map((p) => `<div class="list-row">
          <span class="avatar sm gray">${icon("box")}</span>
          <div class="list-main">
            <div class="list-title">${esc(p.name)}</div>
            <div class="list-sub">${esc(t("laporan.deadSlowProduct", { suggestion: deadSuggestion(p) }))}</div>
          </div>
        </div>`).join("")}
        ${ds.slow_ingredients.slice(0, 5).map((p) => `<div class="list-row">
          <span class="avatar sm gray">${icon("box")}</span>
          <div class="list-main">
            <div class="list-title">${esc(t("laporan.deadSlowIngredientTitle", { name: p.name, qty: p.stock, unit: p.unit }))}</div>
            <div class="list-sub">${esc(t("laporan.deadSlowIngredient", { value: fmtMoney(p.value_at_risk) }))}</div>
            <div class="list-sub">${esc(deadSuggestion(p))}</div>
          </div>
        </div>`).join("")}
      ` : emptyState("checkCircle", t("laporan.deadAllSafeTitle"), t("laporan.deadAllSafeText"))}
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon("chat")} ${esc(t("copilot.title"))}</h3><span class="badge muted">${esc(t("copilot.badge"))}</span></div>
      <p class="field-hint">${icon("info")}<span>${esc(t("copilot.hint"))}</span></p>
      <div class="chip-row">
        <button class="chip-btn" type="button" data-q="${esc(t("copilot.qProfit"))}">${esc(t("copilot.chipProfit"))}</button>
        <button class="chip-btn" type="button" data-q="${esc(t("copilot.qProduct"))}">${esc(t("copilot.chipProduct"))}</button>
        <button class="chip-btn" type="button" data-q="${esc(t("copilot.qStock"))}">${esc(t("copilot.chipStock"))}</button>
        <button class="chip-btn" type="button" data-q="${esc(t("copilot.qYear"))}">${esc(t("copilot.chipYear"))}</button>
        <button class="chip-btn" type="button" data-q="${esc(t("copilot.qBestMonth"))}">${esc(t("copilot.chipBestMonth"))}</button>
        <button class="chip-btn" type="button" data-q="${esc(t("copilot.qDeclining"))}">${esc(t("copilot.chipDeclining"))}</button>
        <button class="chip-btn" type="button" data-q="${esc(t("copilot.qCostUp"))}">${esc(t("copilot.chipCostUp"))}</button>
      </div>
      <form id="copilotForm" class="inline-row">
        <input id="fQuestion" maxlength="300" placeholder="${esc(t("copilot.placeholder"))}" required aria-label="${esc(t("copilot.askAria"))}">
        <button class="btn primary" type="submit">${esc(t("copilot.ask"))}</button>
      </form>
      ${S.copilotAnswer ? `<pre class="answer-box">${esc(S.copilotAnswer.answer)}</pre><p class="field-hint" style="margin-top:8px">${icon("info")}<span>${esc(S.copilotAnswer.note || "")}</span></p>` : ""}
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon("flask")} ${esc(t("simulator.title"))}</h3><span class="sec-hint">${esc(t("laporan.lastNDays", { n: S.period }))}</span></div>
      <p class="field-hint">${icon("info")}<span>${esc(t("simulator.hint", { from: fmtDate(r.from), to: fmtDate(r.to) }))}</span></p>
      <form id="simForm" class="inline-form" style="margin-top:10px">
        <div class="grid2">
          <label>${esc(t("simulator.price"))} <input id="sPrice" type="number" step="0.1" inputmode="decimal" value="${sim.price_change_pct}"></label>
          <label>${esc(t("simulator.volume"))} <input id="sVol" type="number" step="0.1" inputmode="decimal" value="${sim.volume_change_pct}"></label>
        </div>
        <div class="grid2">
          <label>${esc(t("simulator.cost"))} <input id="sCost" type="number" step="0.1" inputmode="decimal" value="${sim.ingredient_cost_change_pct}"></label>
          <label>${esc(t("simulator.discount"))} <input id="sDisc" type="number" step="0.1" min="0" max="90" inputmode="decimal" value="${sim.discount_pct}"></label>
        </div>
        <button class="btn soft" type="submit">${icon("flask")} ${esc(t("simulator.run"))}</button>
      </form>
      ${S.simResult ? (() => {
        const base = S.simResult.base;
        const sc = S.simResult.scenario;
        const diff = sc.estimated_profit - base.estimated_profit;
        return `<div class="receipt-box">
          <div class="kv"><span class="k">${esc(t("simulator.baseRevenue"))}</span><span class="v num">${fmtMoney(base.revenue)}</span></div>
          <div class="kv"><span class="k">${esc(t("simulator.scenarioRevenue"))}</span><span class="v num">${fmtMoney(sc.revenue)}</span></div>
          <div class="kv"><span class="k">${esc(t("simulator.baseProfit"))}</span><span class="v num">${fmtMoney(base.estimated_profit)}</span></div>
          <div class="kv"><span class="k">${esc(t("simulator.scenarioProfit"))}</span><span class="v num">${fmtMoney(sc.estimated_profit)}</span></div>
          <div class="kv total"><span class="k">${esc(t("simulator.profitChange"))}</span><span class="v num ${diff >= 0 ? "amount-pos" : "amount-neg"}">${diff >= 0 ? "+" : "−"}${fmtMoney(Math.abs(diff))}</span></div>
          <div class="kv" style="margin-top:6px"><span class="k">${esc(t("simulator.breakEven"))}</span><span class="v num">${S.simResult.break_even.units_per_day === null ? "-" : esc(t("simulator.breakEvenUnits", { units: fmtNumber(S.simResult.break_even.units_per_day, { maximumFractionDigits: 2 }) }))}</span></div>
          <p class="field-hint" style="margin-top:6px">${icon("info")}<span>${esc(t(S.simResult.break_even.units_per_day === null ? "simulator.breakEvenNone" : "simulator.breakEvenNote"))} ${esc(t("simulator.assumptionNote"))}</span></p>
        </div>`;
      })() : ""}
    </div>
    </div>
    </div>`;

  bindTabs();
  each("[data-period]", "click", (e, el) => { S.period = Number(el.dataset.period); enterLaporan(); });
  each("[data-csv]", "click", (e, el) => downloadCsv(el.dataset.csv));
  each("[data-q]", "click", (e, el) => { $("fQuestion").value = el.dataset.q; $("copilotForm").requestSubmit(); });
  on("copilotForm", "submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = t("copilot.thinking"); }
    try {
      S.copilotAnswer = await api("POST", "/v1/copilot", { question: $("fQuestion").value.trim(), lang: getLanguage() });
      renderLaporanSummary();
    } catch (err) {
      toast(err.message);
      if (btn) { btn.disabled = false; btn.textContent = t("copilot.ask"); }
    }
  });
  on("simForm", "submit", async (e) => {
    e.preventDefault();
    S.simInputs = { price_change_pct: numVal("sPrice"), volume_change_pct: numVal("sVol"), ingredient_cost_change_pct: numVal("sCost"), discount_pct: numVal("sDisc") };
    try {
      S.simResult = await api("POST", "/v1/simulator", { ...S.simInputs, period_days: S.period });
      renderLaporanSummary();
    } catch (err) {
      toast(err.message);
    }
  });
}

async function downloadCsv(type) {
  try {
    const { from, to } = S.report;
    const res = await fetch(`/v1/reports/export.csv?type=${type}&from=${from}&to=${to}`, { headers: { Authorization: `Bearer ${authToken()}` } });
    if (!res.ok) throw new Error(t("laporan.exportFailed"));
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `umkm-os-${type}-${from}-${to}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    toast(err.message);
  }
}
