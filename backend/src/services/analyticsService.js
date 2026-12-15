// Financial analytics service. Formula definitions are documented in docs/FINANCIAL_ANALYTICS.md.
// revenue              = SUM(total) of completed sales (total = subtotal - discount)
// cogs                 = SUM(ROUND(hpp_snapshot * qty)) of completed sale lines (historical snapshot)
// gross_profit         = revenue - cogs
// operating_expenses   = SUM(amount) of recorded expenses (till + other)
// net_profit           = gross_profit - operating_expenses
// profit_margin_pct    = net_profit / revenue * 100 (null when revenue = 0)
// gross_margin_pct     = gross_profit / revenue * 100 (null when revenue = 0)
// Voided sales and voided expenses are excluded from every metric.
import { addDays, businessDate, nowIso } from "../lib/dates.js";
import { roundRupiah } from "../lib/money.js";
import * as v from "../lib/validate.js";
import {
  salesAggregate,
  cogsAggregate,
  expenseAggregate,
  voidedCount,
  dailySeries,
  topProducts,
  expensesByCategory,
} from "../repositories/analyticsRepository.js";
import { PROFIT_NOTE } from "./reportService.js";
import { resolvePeriods, PERIODS, COMPARISONS } from "./periods.js";
import { buildAnalyticsInsights } from "./analyticsInsights.js";

const round1 = (n) => Math.round(n * 10) / 10;

export function pctChange(a, b) {
  if (b === 0) return a === 0 ? 0 : null;
  return round1(((a - b) / Math.abs(b)) * 100);
}

function margin(part, whole) {
  return whole > 0 ? round1((part / whole) * 100) : null;
}

export function metricsFor(db, businessId, from, to) {
  const s = salesAggregate(db, businessId, from, to);
  const c = cogsAggregate(db, businessId, from, to);
  const e = expenseAggregate(db, businessId, from, to);
  const voided = voidedCount(db, businessId, from, to);
  const gross = s.revenue - c.cogs;
  const net = gross - e.total;
  const metrics = {
    from,
    to,
    revenue: s.revenue,
    cogs: c.cogs,
    gross_profit: gross,
    operating_expenses: e.total,
    net_profit: net,
    profit_margin_pct: margin(net, s.revenue),
    gross_margin_pct: margin(gross, s.revenue),
    transaction_count: s.transaction_count,
    voided_count: voided,
    items_sold: Math.round(c.items_sold * 1000) / 1000,
    subtotal: s.subtotal,
    discount_total: s.discount_total,
    paid_revenue: s.paid_revenue,
    unpaid_revenue: s.unpaid_revenue,
    cash_revenue: s.cash_revenue,
    non_cash_revenue: s.non_cash_revenue,
    cash_expenses: e.cash_expenses,
    other_expenses: e.total - e.cash_expenses,
    average_transaction: s.transaction_count > 0 ? roundRupiah(s.revenue / s.transaction_count) : 0,
    is_empty: s.transaction_count === 0 && e.total === 0,
  };
  // Aliases used by older screens and the classic reports API.
  metrics.sales_total = metrics.revenue;
  metrics.cogs_total = metrics.cogs;
  metrics.expenses_total = metrics.operating_expenses;
  metrics.estimated_profit = metrics.net_profit;
  return metrics;
}

function changeEntry(key, a, b) {
  const av = a[key];
  const bv = b[key];
  const delta = round1(av - bv);
  return {
    a: av,
    b: bv,
    delta: key.endsWith("_pct") ? delta : Math.round(delta),
    pct: pctChange(av, bv),
    direction: delta > 0 ? "up" : delta < 0 ? "down" : "flat",
  };
}

export function buildChanges(a, b) {
  const keys = [
    "revenue",
    "cogs",
    "gross_profit",
    "operating_expenses",
    "net_profit",
    "transaction_count",
    "average_transaction",
    "discount_total",
    "cash_revenue",
    "unpaid_revenue",
  ];
  const out = {};
  for (const k of keys) out[k] = changeEntry(k, a, b);
  out.profit_margin_pct = {
    a: a.profit_margin_pct,
    b: b.profit_margin_pct,
    delta_pp: a.profit_margin_pct === null || b.profit_margin_pct === null ? null : round1(a.profit_margin_pct - b.profit_margin_pct),
    direction:
      a.profit_margin_pct === null || b.profit_margin_pct === null
        ? "flat"
        : a.profit_margin_pct > b.profit_margin_pct
          ? "up"
          : a.profit_margin_pct < b.profit_margin_pct
            ? "down"
            : "flat",
  };
  out.gross_margin_pct = {
    a: a.gross_margin_pct,
    b: b.gross_margin_pct,
    delta_pp: a.gross_margin_pct === null || b.gross_margin_pct === null ? null : round1(a.gross_margin_pct - b.gross_margin_pct),
  };
  return out;
}

function dailyBreakdown(db, businessId, range) {
  const raw = new Map(dailySeries(db, businessId, range.from, range.to).map((r) => [r.date, r]));
  const out = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) {
    const r = raw.get(d) || { revenue: 0, cogs: 0, operating_expenses: 0, transactions: 0, items_sold: 0 };
    const gross = r.revenue - r.cogs;
    out.push({
      date: d,
      revenue: r.revenue,
      cogs: r.cogs,
      gross_profit: gross,
      operating_expenses: r.operating_expenses,
      net_profit: gross - r.operating_expenses,
      transactions: r.transactions,
      items_sold: Math.round(r.items_sold * 1000) / 1000,
      has_data: r.transactions > 0 || r.operating_expenses > 0,
    });
  }
  return out;
}

function monthsBetween(from, to) {
  const list = [];
  let [y, m] = from.slice(0, 7).split("-").map(Number);
  const endKey = to.slice(0, 7);
  for (;;) {
    const key = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
    list.push(key);
    if (key === endKey) break;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return list;
}

function monthBounds(monthKey) {
  const [y, m] = monthKey.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${monthKey}-01`, to: `${monthKey}-${String(last).padStart(2, "0")}` };
}

function monthlyMetrics(db, businessId, range) {
  return monthsBetween(range.from, range.to).map((month) => {
    const bounds = monthBounds(month);
    const from = bounds.from < range.from ? range.from : bounds.from;
    const to = bounds.to > range.to ? range.to : bounds.to;
    const m = metricsFor(db, businessId, from, to);
    return {
      month,
      from,
      to,
      revenue: m.revenue,
      cogs: m.cogs,
      gross_profit: m.gross_profit,
      operating_expenses: m.operating_expenses,
      net_profit: m.net_profit,
      profit_margin_pct: m.profit_margin_pct,
      transaction_count: m.transaction_count,
    };
  });
}

function pickDay(d) {
  return d ? { date: d.date, revenue: d.revenue, net_profit: d.net_profit, transactions: d.transactions } : null;
}

export function parseAnalyticsQuery(query) {
  return {
    period: v.enumm(query.period || "month", "Periode", PERIODS),
    date: query.date || undefined,
    from: query.from || undefined,
    to: query.to || undefined,
    compare: v.enumm(query.compare || "previous", "Pembanding", COMPARISONS),
    from_b: query.from_b || undefined,
    to_b: query.to_b || undefined,
  };
}

export function buildAnalyticsReport(db, businessId, business, input, now = new Date()) {
  const today = businessDate(now, business.timezone, business.day_start_hour);
  const ranges = resolvePeriods(input, today);
  const a = metricsFor(db, businessId, ranges.period_a.from, ranges.period_a.to);
  const b = ranges.period_b ? metricsFor(db, businessId, ranges.period_b.from, ranges.period_b.to) : null;
  const changes = b ? buildChanges(a, b) : null;
  const daily = dailyBreakdown(db, businessId, ranges.period_a);
  const monthsA = monthlyMetrics(db, businessId, ranges.period_a);
  const monthsB = ranges.period_b ? monthlyMetrics(db, businessId, ranges.period_b) : [];
  const len = Math.max(monthsA.length, monthsB.length);
  const monthly = [];
  for (let i = 0; i < len; i += 1) {
    const ma = monthsA[i] || null;
    const mb = monthsB[i] || null;
    monthly.push({
      index: i,
      month_a: ma ? ma.month : null,
      month_b: mb ? mb.month : null,
      a: ma
        ? { revenue: ma.revenue, cogs: ma.cogs, gross_profit: ma.gross_profit, operating_expenses: ma.operating_expenses, net_profit: ma.net_profit, profit_margin_pct: ma.profit_margin_pct, transaction_count: ma.transaction_count }
        : null,
      b: mb
        ? { revenue: mb.revenue, cogs: mb.cogs, gross_profit: mb.gross_profit, operating_expenses: mb.operating_expenses, net_profit: mb.net_profit, profit_margin_pct: mb.profit_margin_pct, transaction_count: mb.transaction_count }
        : null,
    });
  }
  const withSales = daily.filter((d) => d.transactions > 0);
  const sorted = [...withSales].sort((x, y) => y.net_profit - x.net_profit || x.date.localeCompare(y.date));
  const top = topProducts(db, businessId, ranges.period_a.from, ranges.period_a.to, 10);
  const expCats = expensesByCategory(db, businessId, ranges.period_a.from, ranges.period_a.to);
  return {
    generated_at: nowIso(now),
    timezone: business.timezone,
    currency: business.currency || "IDR",
    period: ranges.period,
    comparison: ranges.comparison,
    anchor: ranges.anchor,
    period_a: ranges.period_a,
    period_b: ranges.period_b,
    summary: a,
    comparison_summary: b,
    changes,
    by_day: daily,
    by_month: monthsA,
    monthly_comparison: monthly,
    best_day: pickDay(sorted[0] || null),
    worst_day: pickDay(sorted.length > 1 ? sorted[sorted.length - 1] : null),
    top_products: top,
    expenses_by_category: expCats,
    insights: buildAnalyticsInsights({ a, b, changes, daily, top_products: top }),
    formula_note: PROFIT_NOTE,
  };
}

