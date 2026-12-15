import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer, api, createOwner } from "./helpers.js";
import { resolvePeriods, countDays } from "../src/services/periods.js";
import { businessDate } from "../src/lib/dates.js";

let srv;
let base;
let owner;
let today;
let ids = {};
let state = {};

async function addIngredient(name, unit, cost) {
  const r = await api(base, "POST", "/v1/ingredients", { token: owner.token, body: { name, unit, cost_per_unit: cost } });
  assert.equal(r.status, 201, r.text);
  return r.json.product;
}

async function sell(body, expected = 201) {
  const r = await api(base, "POST", "/v1/sales", { token: owner.token, body });
  assert.equal(r.status, expected, r.text);
  return r.json.transaction;
}

async function spend(body) {
  const r = await api(base, "POST", "/v1/expenses", { token: owner.token, body });
  assert.equal(r.status, 201, r.text);
  return r.json.expense;
}

before(async () => {
  srv = await startTestServer();
  base = srv.base;
  owner = await createOwner(base, { phone: "085555555555", name: "Bu Analitik", business: "Warung Analitik" });
  const me = await api(base, "GET", "/v1/auth/me", { token: owner.token });
  today = me.json.today;

  const kopi = await addIngredient("Kopi", "g", 100);
  const cup = await addIngredient("Cup", "pcs", 500);
  ids = { kopi: kopi.id, cup: cup.id };

  const a = await api(base, "POST", "/v1/products", { token: owner.token, body: { name: "Produk A", unit: "gelas", price: 10000, fixed_hpp: 1 } });
  const b = await api(base, "POST", "/v1/products", { token: owner.token, body: { name: "Produk B", unit: "porsi", price: 5000, fixed_hpp: 2000 } });
  ids.a = a.json.product.id;
  ids.b = b.json.product.id;
  const recipe = await api(base, "PUT", `/v1/products/${ids.a}/recipe`, {
    token: owner.token,
    body: { yield_qty: 1, waste_pct: 0, items: [{ ingredient_id: ids.kopi, qty: 10 }, { ingredient_id: ids.cup, qty: 1 }] },
  });
  assert.equal(recipe.status, 200, recipe.text);
  assert.equal(recipe.json.product.hpp, 1500);

  // ---- January 2026 -------------------------------------------------------
  // 10 Jan: A x2 discount 1000 (total 19000, cogs 3000) + B x1 (5000, cogs 2000)
  await sell({ business_date: "2026-01-10", payment_method: "cash", amount_paid: 30000, discount_total: 1000, items: [{ product_id: ids.a, qty: 2 }] });
  await sell({ business_date: "2026-01-10", payment_method: "qris", items: [{ product_id: ids.b, qty: 1 }] });
  // 11 Jan: A x1 unpaid (10000, cogs 1500) + one cancelled sale that must be excluded
  await sell({ business_date: "2026-01-11", payment_method: "unpaid", items: [{ product_id: ids.a, qty: 1 }] });
  const voided = await sell({ business_date: "2026-01-11", payment_method: "qris", items: [{ product_id: ids.a, qty: 1 }] });
  srv.db.prepare("UPDATE transactions SET status = 'voided' WHERE id = ?").run(voided.id);
  // 12 Jan: A x3 cash (30000, cogs 4500)
  await sell({ business_date: "2026-01-12", payment_method: "cash", amount_paid: 30000, items: [{ product_id: ids.a, qty: 3 }] });
  await spend({ business_date: "2026-01-10", amount: 4000, paid_from: "till", note: "gas" });
  await spend({ business_date: "2026-01-11", amount: 1000, paid_from: "other", note: "parkir" });

  // ---- January 2025 -------------------------------------------------------
  await sell({ business_date: "2025-01-05", payment_method: "cash", amount_paid: 10000, items: [{ product_id: ids.a, qty: 1 }] });
  await sell({ business_date: "2025-01-05", payment_method: "qris", items: [{ product_id: ids.b, qty: 2 }] });
  await spend({ business_date: "2025-01-06", amount: 2000, paid_from: "till", note: "gas" });

  // ---- Today: a sale and a voided expense ---------------------------------
  await sell({ payment_method: "qris", items: [{ product_id: ids.b, qty: 1 }] });
  const voidExpense = await spend({ amount: 7000, paid_from: "till", note: "salah catat" });
  const voidRes = await api(base, "POST", `/v1/expenses/${voidExpense.id}/void`, { token: owner.token, body: { reason: "salah input" } });
  assert.equal(voidRes.status, 200, voidRes.text);

  // Now the ingredient price doubles. Historical profit must NOT change.
  const buy = await api(base, "POST", "/v1/inventory/purchases", { token: owner.token, body: { product_id: ids.kopi, qty: 100, unit: "g", total_cost: 20000 } });
  assert.equal(buy.status, 201, buy.text);
  const prod = await api(base, "GET", `/v1/products/${ids.a}`, { token: owner.token });
  assert.equal(prod.json.product.hpp, 2500, "current HPP rises after purchase");
});

after(async () => {
  await srv.close();
});

test("periods: month, week, quarter, year, custom, and fair partial comparisons", () => {
  const m = resolvePeriods({ period: "month", date: "2026-01-31", compare: "previous" }, "2026-03-15");
  assert.deepEqual(m.period_a.from, "2026-01-01");
  assert.deepEqual(m.period_a.to, "2026-01-31");
  assert.deepEqual([m.period_b.from, m.period_b.to], ["2025-12-01", "2025-12-31"]);

  const q = resolvePeriods({ period: "quarter", date: "2026-05-31", compare: "previous" }, "2026-05-31");
  assert.deepEqual([q.period_a.from, q.period_a.to], ["2026-04-01", "2026-05-31"]);
  assert.deepEqual([q.period_b.from, q.period_b.to], ["2026-01-01", "2026-03-02"], "Q2 so far = 61 days, matched with the first 61 days of Q1");

  const w = resolvePeriods({ period: "week", date: "2026-01-11", compare: "previous" }, "2026-03-15");
  assert.deepEqual([w.period_a.from, w.period_a.to], ["2026-01-05", "2026-01-11"]);
  assert.deepEqual([w.period_b.from, w.period_b.to], ["2025-12-29", "2026-01-04"]);

  // Incomplete current month: same elapsed window of the reference month.
  const partial = resolvePeriods({ period: "month", date: "2026-03-15", compare: "previous" }, "2026-03-15");
  assert.deepEqual([partial.period_a.from, partial.period_a.to], ["2026-03-01", "2026-03-15"]);
  assert.deepEqual([partial.period_b.from, partial.period_b.to], ["2026-02-01", "2026-02-15"]);
  assert.equal(countDays(partial.period_b), countDays(partial.period_a));

  // Leap-day clamp for year-ago and month-end clamp for previous month.
  const leap = resolvePeriods({ period: "month", date: "2024-02-29", compare: "year_ago" }, "2026-12-15");
  assert.deepEqual([leap.period_b.from, leap.period_b.to], ["2023-02-01", "2023-02-28"]);
  const mar = resolvePeriods({ period: "month", date: "2026-03-31", compare: "previous" }, "2026-12-15");
  assert.deepEqual([mar.period_b.from, mar.period_b.to], ["2026-02-01", "2026-02-28"]);

  const y = resolvePeriods({ period: "year", date: "2025-12-31", compare: "year_ago" }, "2026-12-15");
  assert.deepEqual([y.period_a.from, y.period_a.to], ["2025-01-01", "2025-12-31"]);
  assert.deepEqual([y.period_b.from, y.period_b.to], ["2024-01-01", "2024-12-31"]);

  const full = resolvePeriods({ period: "custom", from: "2026-01-01", to: "2026-12-31", compare: "year_ago" }, "2026-12-15");
  assert.deepEqual([full.period_b.from, full.period_b.to], ["2025-01-01", "2025-12-31"]);

  assert.throws(() => resolvePeriods({ period: "nope" }, "2026-12-15"));
  assert.throws(() => resolvePeriods({ period: "custom", from: "2026-02-01", to: "2026-01-01" }, "2026-12-15"));
  assert.throws(() => resolvePeriods({ period: "custom", from: "2024-01-01", to: "2026-01-01" }, "2026-12-15"));
});

test("timezone: business date follows the configured timezone and day start hour", () => {
  const instant = new Date("2026-12-15T18:30:00Z");
  assert.equal(businessDate(instant, "Asia/Jakarta", 0), "2026-12-16", "00:30 WIB is already the next day");
  assert.equal(businessDate(instant, "Asia/Jakarta", 4), "2026-12-15", "before 04:00 belongs to the previous business day");
  assert.equal(businessDate(instant, "Asia/Makassar", 0), "2026-12-16");
  assert.equal(businessDate(new Date("2026-12-15T16:30:00Z"), "Asia/Jayapura", 0), "2026-12-16", "01:30 WIT");
});

test("analytics: monthly metrics use historical HPP snapshots, exclude void, handle discounts and unpaid", async () => {
  const r = await api(base, "GET", "/v1/analytics/report?period=month&date=2026-01-31&compare=previous", { token: owner.token });
  assert.equal(r.status, 200, r.text);
  const rep = r.json;
  assert.deepEqual([rep.period_a.from, rep.period_a.to], ["2026-01-01", "2026-01-31"]);
  const a = rep.summary;
  assert.equal(a.revenue, 64000);
  assert.equal(a.cogs, 11000, "uses sale-time HPP snapshot 1500/2000, not the new 2500 HPP");
  assert.equal(a.gross_profit, 53000);
  assert.equal(a.operating_expenses, 5000);
  assert.equal(a.net_profit, 48000);
  assert.equal(a.profit_margin_pct, 75);
  assert.equal(a.gross_margin_pct, 82.8);
  assert.equal(a.transaction_count, 4);
  assert.equal(a.voided_count, 1);
  assert.equal(a.items_sold, 7);
  assert.equal(a.discount_total, 1000);
  assert.equal(a.unpaid_revenue, 10000);
  assert.equal(a.paid_revenue, 54000);
  assert.equal(a.cash_revenue, 49000);
  assert.equal(a.non_cash_revenue, 5000);
  assert.equal(a.average_transaction, 16000);
  assert.equal(a.is_empty, false);
  // Aliases for older clients
  assert.equal(a.sales_total, a.revenue);
  assert.equal(a.estimated_profit, a.net_profit);

  // December 2025 is empty
  assert.equal(rep.comparison_summary.is_empty, true);
  assert.equal(rep.changes.revenue.pct, null);
  assert.equal(rep.changes.revenue.direction, "up");
  assert.ok(rep.insights.some((i) => i.code === "no_baseline"));

  // Best and worst day
  assert.equal(rep.best_day.date, "2026-01-12");
  assert.equal(rep.best_day.net_profit, 25500);
  assert.equal(rep.worst_day.date, "2026-01-11");
  assert.equal(rep.worst_day.net_profit, 7500);

  // Daily breakdown covers every day of the month, including days with no data
  assert.equal(rep.by_day.length, 31);
  assert.equal(rep.by_day[0].date, "2026-01-01");
  assert.equal(rep.by_day[0].has_data, false);
  assert.equal(rep.by_day.find((d) => d.date === "2026-01-10").net_profit, 15000);

  // Top product gross profit uses line totals and hpp snapshot
  const top = rep.top_products.find((p) => p.name === "Produk A");
  assert.equal(top.cogs, 9000);
  assert.equal(top.qty_sold, 6);
});

test("analytics: year-over-year January 2026 vs January 2025 and custom Jan-Dec", async () => {
  const r = await api(base, "GET", "/v1/analytics/report?period=month&date=2026-01-31&compare=year_ago", { token: owner.token });
  assert.equal(r.status, 200, r.text);
  const rep = r.json;
  assert.deepEqual([rep.period_b.from, rep.period_b.to], ["2025-01-01", "2025-01-31"]);
  const a = rep.summary;
  const b = rep.comparison_summary;
  assert.equal(b.revenue, 20000);
  assert.equal(b.cogs, 5500);
  assert.equal(b.gross_profit, 14500);
  assert.equal(b.operating_expenses, 2000);
  assert.equal(b.net_profit, 12500);
  assert.equal(b.profit_margin_pct, 62.5);
  assert.equal(rep.changes.revenue.a, 64000);
  assert.equal(rep.changes.revenue.b, 20000);
  assert.equal(rep.changes.revenue.pct, 220);
  assert.equal(rep.changes.revenue.direction, "up");
  assert.equal(rep.changes.net_profit.pct, 284);
  assert.equal(rep.changes.profit_margin_pct.delta_pp, 12.5);
  assert.equal(rep.changes.profit_margin_pct.direction, "up");
  assert.ok(rep.insights.some((i) => i.code === "profit_up"));
  // Monthly comparison chart aligns Jan 2026 with Jan 2025
  assert.equal(rep.monthly_comparison.length, 1);
  assert.equal(rep.monthly_comparison[0].month_a, "2026-01");
  assert.equal(rep.monthly_comparison[0].month_b, "2025-01");
  assert.equal(rep.monthly_comparison[0].b.revenue, 20000);

  // Custom full-year window Jan-Dec 2026 vs Jan-Dec 2025 (year_ago)
  const y = await api(base, "GET", "/v1/analytics/report?period=custom&from=2026-01-01&to=2026-12-31&compare=year_ago", { token: owner.token });
  assert.equal(y.status, 200, y.text);
  assert.deepEqual([y.json.period_a.from, y.json.period_a.to], ["2026-01-01", "2026-12-31"]);
  assert.deepEqual([y.json.period_b.from, y.json.period_b.to], ["2025-01-01", "2025-12-31"]);
  assert.equal(y.json.monthly_comparison.length, 12);
  assert.ok(y.json.monthly_comparison.every((m) => m.a !== null && m.b !== null));

  // Custom explicit A vs B
  const c = await api(
    base,
    "GET",
    "/v1/analytics/report?period=custom&from=2026-01-01&to=2026-01-31&compare=custom&from_b=2025-01-01&to_b=2025-01-31",
    { token: owner.token }
  );
  assert.equal(c.status, 200, c.text);
  assert.equal(c.json.changes.revenue.pct, 220);
});

test("analytics: week, quarter, day periods and the current partial month", async () => {
  const w = await api(base, "GET", "/v1/analytics/report?period=week&date=2026-01-11&compare=previous", { token: owner.token });
  assert.equal(w.status, 200, w.text);
  assert.deepEqual([w.json.period_a.from, w.json.period_a.to], ["2026-01-05", "2026-01-11"]);
  assert.deepEqual([w.json.period_b.from, w.json.period_b.to], ["2025-12-29", "2026-01-04"]);
  assert.equal(w.json.summary.revenue, 19000 + 5000 + 10000);
  assert.equal(w.json.by_day.length, 7);

  const q = await api(base, "GET", "/v1/analytics/report?period=quarter&date=2026-03-31&compare=previous", { token: owner.token });
  assert.equal(q.status, 200, q.text);
  assert.deepEqual([q.json.period_a.from, q.json.period_a.to], ["2026-01-01", "2026-03-31"]);
  assert.equal(q.json.summary.revenue, 64000);
  assert.deepEqual([q.json.period_b.from, q.json.period_b.to], ["2025-10-01", "2025-12-31"]);
  assert.equal(q.json.by_month.length, 3);

  const d = await api(base, "GET", "/v1/analytics/report?period=day&date=2026-01-10&compare=previous", { token: owner.token });
  assert.equal(d.status, 200, d.text);
  assert.equal(d.json.summary.revenue, 24000);
  assert.deepEqual([d.json.period_b.from, d.json.period_b.to], ["2026-01-09", "2026-01-09"]);
  assert.equal(d.json.comparison_summary.is_empty, true);

  // Current month: incomplete period compared with the same elapsed days of last month
  const cur = await api(base, "GET", `/v1/analytics/report?period=month&date=${today}&compare=previous`, { token: owner.token });
  assert.equal(cur.status, 200, cur.text);
  assert.equal(cur.json.period_a.from, `${today.slice(0, 7)}-01`);
  assert.equal(cur.json.period_a.to, today);
  const dayOfMonth = Number(today.slice(8, 10));
  assert.equal(countDays(cur.json.period_a), dayOfMonth);
  assert.equal(countDays(cur.json.period_b), dayOfMonth);
  // Today has one qris sale of 5000 and one voided expense that must not count
  assert.equal(cur.json.summary.operating_expenses, 0);
  if (today.slice(0, 7) === "2026-12") {
    assert.equal(cur.json.summary.revenue, 5000);
    assert.equal(cur.json.summary.cogs, 2000);
    assert.equal(cur.json.summary.net_profit, 3000);
  }

  // A year period is partial when the anchor is the current year
  const yr = await api(base, "GET", `/v1/analytics/report?period=year&date=${today}&compare=year_ago`, { token: owner.token });
  assert.equal(yr.status, 200, yr.text);
  assert.equal(yr.json.period_a.to, today);
  assert.equal(yr.json.period_b.to, `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`);
});

test("analytics: empty period, summary endpoint, validation, RBAC", async () => {
  const empty = await api(base, "GET", "/v1/analytics/report?period=month&date=2024-06-30&compare=year_ago", { token: owner.token });
  assert.equal(empty.status, 200, empty.text);
  assert.equal(empty.json.summary.is_empty, true);
  assert.equal(empty.json.summary.revenue, 0);
  assert.equal(empty.json.summary.profit_margin_pct, null);
  assert.equal(empty.json.comparison_summary.is_empty, true);
  assert.equal(empty.json.changes.revenue.pct, 0);
  assert.equal(empty.json.best_day, null);
  assert.equal(empty.json.worst_day, null);
  assert.ok(empty.json.insights.some((i) => i.code === "empty_period"));

  const sum = await api(base, "GET", "/v1/analytics/summary?from=2026-01-01&to=2026-01-31", { token: owner.token });
  assert.equal(sum.status, 200, sum.text);
  assert.equal(sum.json.summary.net_profit, 48000);
  assert.equal(sum.json.currency, "IDR");

  for (const q of [
    "period=decade",
    "period=custom&from=2026-01-01",
    "period=custom&from=2026-02-01&to=2026-01-01",
    "period=custom&from=2024-01-01&to=2026-01-01",
    "period=month&compare=custom",
    "period=month&compare=sideways",
  ]) {
    const bad = await api(base, "GET", `/v1/analytics/report?${q}`, { token: owner.token });
    assert.equal(bad.status, 400, `${q} should be rejected: ${bad.text}`);
  }

  // Cashier cannot read analytics
  const m = await api(base, "POST", "/v1/business/members", { token: owner.token, body: { phone: "086666666666", name: "Kasir", pin: "1234", role: "cashier" } });
  assert.equal(m.status, 201, m.text);
  const login = await api(base, "POST", "/v1/auth/login", { body: { phone: "086666666666", pin: "1234" } });
  const cashier = login.json.token;
  for (const path of ["/v1/analytics/report", "/v1/analytics/summary"]) {
    const r = await api(base, "GET", path, { token: cashier });
    assert.equal(r.status, 403, `${path} should be forbidden for cashier`);
  }
  const other = await createOwner(base, { phone: "087777777777", name: "Usaha Lain", business: "Usaha Lain" });
  const iso = await api(base, "GET", "/v1/analytics/report?period=month&date=2026-01-31", { token: other.token });
  assert.equal(iso.status, 200, iso.text);
  assert.equal(iso.json.summary.is_empty, true, "data isolation: other business sees no sales");
});
