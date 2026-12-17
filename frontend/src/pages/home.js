// Home / Beranda: today's profit hero, quick actions, attention cards, recent transactions.
import { S, view } from "../state.js";
import { t } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import {
  esc, on, each, fmtMoney, fmtDate, pageHead, loadingView, errorView, emptyState,
  insightCard, homeStat, methodIcon, methodLabel, toast,
} from "../components/ui.js";
import { api } from "../services/api.js";
import { setActiveNav } from "../shell.js";
import { go } from "../navigation.js";

export async function renderHome() {
  setActiveNav("home");
  loadingView();
  try {
    const isOwner = S.me.role === "owner";
    const [dash, ins, onboarding] = await Promise.all([
      api("GET", "/v1/dashboard"),
      isOwner ? api("GET", "/v1/insights").catch(() => ({ cards: [] })) : Promise.resolve({ cards: [] }),
      isOwner ? api("GET", "/v1/onboarding").catch(() => null) : Promise.resolve(null),
    ]);
    S.onboarding = onboarding;
    const ob = onboarding && !onboarding.all_done && !onboarding.is_demo ? onboarding : null;
    const tSum = dash.today;
    const y = dash.yesterday || {};
    // The hero already shows today's profit, so the "Perlu perhatian" list skips that duplicate card.
    const cards = (ins.cards || []).filter((c) => c.code !== "profit_today").slice(0, 3);
    let delta = "";
    if (y.transaction_count > 0 && tSum.transaction_count > 0) {
      if (y.estimated_profit > 0) {
        const pct = Math.round(((tSum.estimated_profit - y.estimated_profit) / y.estimated_profit) * 100);
        const up = pct >= 0;
        delta = `<span class="hero-delta">${icon(up ? "trendUp" : "trendDown")} ${esc(t(up ? "home.deltaUp" : "home.deltaDown", { pct: Math.abs(pct) }))}</span>`;
      } else {
        delta = `<span class="hero-delta">${esc(t("home.deltaYesterday", { amount: fmtMoney(y.estimated_profit) }))}</span>`;
      }
    }
    const best = (dash.best_sellers_today || [])[0];
    const bestSub = best ? t("home.statBestSub", { qty: best.qty_sold }) : t("home.statBestNone");
    const lowStock = dash.low_stock || [];
    const expiring = dash.expiring_soon || [];
    view().innerHTML = `
      ${pageHead(t("home.title"), t("home.sub", { date: fmtDate(dash.business_date) }))}
      ${ob ? `<div class="card onboarding-card">
        <div class="card-head"><h3>${icon("checkCircle")} ${esc(t("onboarding.title"))}</h3><span class="badge blue">${esc(t("onboarding.progress", { done: ob.completed_count, total: ob.total }))}</span></div>
        <p class="field-hint" style="margin-bottom:10px">${icon("info")}<span>${esc(t("onboarding.sub"))}</span></p>
        <div class="checklist">
          ${ob.steps.map((s) => s.done
            ? `<div class="check-row done"><span class="check-dot">${icon("check")}</span><span class="check-label">${esc(t(`onboarding.step.${s.key}`))}</span><span class="badge ok">${esc(t("onboarding.doneBadge"))}</span></div>`
            : `<button type="button" class="check-row todo" data-ob-step="${esc(s.key)}"><span class="check-dot"></span><span class="check-label">${esc(t(`onboarding.step.${s.key}`))}</span>${icon("chevronRight")}</button>`).join("")}
        </div>
      </div>` : ""}
      <div class="dash-grid">
      <div class="dash-main">
      <div class="card hero">
        <div class="hero-top">
          <span class="hero-label">${icon("trendUp")} ${esc(t("home.heroLabel"))}</span>
          ${delta}
        </div>
        <div class="hero-value num">${fmtMoney(tSum.estimated_profit)}</div>
        <div class="hero-split">
          <div class="hero-item"><span class="hero-k">${esc(t("home.sales"))}</span><span class="hero-v num">${fmtMoney(tSum.sales_total)}</span></div>
          <div class="hero-item"><span class="hero-k">${esc(t("home.expenses"))}</span><span class="hero-v num">${fmtMoney(tSum.expenses_total)}</span></div>
          <div class="hero-item"><span class="hero-k">${esc(t("home.grossProfit"))}</span><span class="hero-v num">${fmtMoney(tSum.gross_profit)}</span></div>
        </div>
      </div>
      <div class="quick-actions">
        <button class="qa primary" id="qSale" type="button">${icon("plus")}<span>${esc(t("home.qSale"))}</span></button>
        <button class="qa" id="qExpense" type="button">${icon("wallet")}<span>${esc(t("home.qExpense"))}</span></button>
        <button class="qa" id="qClose" type="button">${icon("lock")}<span>${esc(t("home.qClose"))}</span></button>
      </div>
      <div class="stat-grid">
        ${homeStat("receipt", t("home.statTransactions"), tSum.transaction_count, t("home.statTransactionsSub"))}
        ${homeStat("wallet", t("home.statDrawer"), dash.drawer.closed_today ? esc(t("home.statDrawerClosed")) : fmtMoney(dash.drawer.expected_cash), dash.drawer.closed_today ? t("home.statDrawerClosedSub") : t("home.statDrawerSub"), "blue")}
        ${homeStat("clock", t("home.statUnpaid"), fmtMoney(tSum.unpaid_total), t("home.statUnpaidSub"), "amber")}
        ${homeStat("box", t("home.statBest"), best ? esc(best.name) : "-", bestSub)}
      </div>
      <p class="field-hint" style="margin-top:10px">${icon("info")}<span>${esc(t("profitNote"))}</span></p>
      </div>
      <div class="dash-side">
      ${cards.length ? `<div class="sec-head"><h2 class="sec-title">${esc(t("home.attention"))}</h2></div>${cards.map(insightCard).join("")}` : ""}
      ${lowStock.length || expiring.length ? `
        <div class="card">
          <div class="card-head"><h3>${icon("alert")} ${esc(t("home.stockCheck"))}</h3><span class="badge warn">${esc(t("home.stockCount", { count: lowStock.length + expiring.length }))}</span></div>
          ${lowStock.map((p) => `
            <div class="list-row">
              <span class="avatar sm amber">${icon("box")}</span>
              <div class="list-main"><div class="list-title">${esc(p.name)}</div><div class="list-sub">${esc(t("home.minStock", { qty: p.min_stock, unit: p.unit }))}</div></div>
              <div class="list-side"><div class="list-title num">${esc(p.qty_on_hand)} ${esc(p.unit)}</div><span class="badge warn">${esc(t("home.lowStockBadge"))}</span></div>
            </div>`).join("")}
          ${expiring.map((l) => `
            <div class="list-row">
              <span class="avatar sm amber">${icon("clock")}</span>
              <div class="list-main"><div class="list-title">${esc(l.name)}</div><div class="list-sub">${esc(t("home.expiring", { date: fmtDate(l.expires_at), days: l.days_left }))}</div></div>
              <div class="list-side"><div class="list-title num">${esc(l.qty)} ${esc(l.unit)}</div><span class="badge warn">${esc(t("home.expiringSoonBadge"))}</span></div>
            </div>`).join("")}
        </div>` : ""}
      <div class="card">
        <div class="card-head"><h3>${esc(t("home.recent"))}</h3>${isOwner && dash.recent_transactions.length ? `<button class="link-btn" type="button" id="goLaporan">${esc(t("home.viewReport"))}</button>` : ""}</div>
        ${dash.recent_transactions.length ? dash.recent_transactions.map((tr) => `
          <div class="list-row">
            <span class="avatar sm ${tr.status === "voided" ? "gray" : tr.is_paid ? "" : "amber"}">${icon(methodIcon(tr.payment_method))}</span>
            <div class="list-main">
              <div class="list-title num">${esc(tr.receipt_no)}</div>
              <div class="list-sub">${esc(methodLabel(tr.payment_method))} · ${tr.status === "voided" ? `<span class="badge bad">${esc(t("badge.voided"))}</span>` : tr.is_paid ? `<span class="badge ok">${esc(t("badge.paid"))}</span>` : `<span class="badge warn">${esc(t("badge.unpaid"))}</span>`}</div>
            </div>
            <div class="list-side">
              <div class="list-title num">${fmtMoney(tr.total)}</div>
              ${isOwner && tr.status === "completed" ? `<button class="btn small danger" type="button" data-void="${esc(tr.id)}">${esc(t("home.voidBtn"))}</button>` : ""}
            </div>
          </div>`).join("") : emptyState("receipt", t("home.recentEmptyTitle"), t("home.recentEmptyText"))}
      </div>
      </div>
      </div>`;
    on("qSale", "click", () => { S.catatTab = "jual"; go("catat"); });
    on("qExpense", "click", () => { S.catatTab = "keluar"; go("catat"); });
    on("qClose", "click", () => go("usaha"));
    on("goLaporan", "click", () => go("laporan"));
    each("[data-ob-step]", "click", (e, el) => {
      const step = el.dataset.obStep;
      if (step === "business") { S.settingsSection = "business"; go("settings"); }
      else if (step === "product" || step === "recipe") { S.produkTab = "produk"; go("produk"); }
      else if (step === "ingredient" || step === "stock") { S.produkTab = "bahan"; go("produk"); }
      else if (step === "sale") { S.catatTab = "jual"; go("catat"); }
      else { S.laporanTab = "summary"; go("laporan"); }
    });
    each("[data-void]", "click", async (e, el) => {
      const reason = window.prompt(t("home.voidPrompt"));
      if (!reason) return;
      try {
        await api("POST", `/v1/sales/${el.dataset.void}/void`, { reason });
        toast(t("home.voidedToast"));
        renderHome();
      } catch (err) {
        toast(err.message);
      }
    });
  } catch (err) {
    errorView(err, renderHome);
  }
}
