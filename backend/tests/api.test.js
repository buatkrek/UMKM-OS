import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer, api, createOwner } from "./helpers.js";

let srv;
let base;
let owner;
let dateToday;
const ids = {};

before(async () => {
  srv = await startTestServer();
  base = srv.base;
  owner = await createOwner(base);
  const me = await api(base, "GET", "/v1/auth/me", { token: owner.token });
  dateToday = me.json.today;
});

after(async () => {
  await srv.close();
});

async function addIngredient(name, unit, cost, min = 0) {
  const r = await api(base, "POST", "/v1/ingredients", { token: owner.token, body: { name, unit, cost_per_unit: cost, min_stock: min } });
  assert.equal(r.status, 201, r.text);
  return r.json.product;
}

test("health endpoint is public", async () => {
  const r = await api(base, "GET", "/v1/health");
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
});

test("auth: register, duplicate phone, wrong PIN, missing token", async () => {
  const dup = await api(base, "POST", "/v1/auth/register", { body: { phone: owner.phone, name: "Lain", pin: "1234" } });
  assert.equal(dup.status, 409);
  const bad = await api(base, "POST", "/v1/auth/login", { body: { phone: owner.phone, pin: "0000" } });
  assert.equal(bad.status, 401);
  const noTok = await api(base, "GET", "/v1/products");
  assert.equal(noTok.status, 401);
});

test("catalog: ingredients, product, recipe HPP", async () => {
  const kopi = await addIngredient("Kopi bubuk", "g", 120, 500);
  const susu = await addIngredient("Susu UHT", "ml", 20, 1000);
  const cup = await addIngredient("Cup", "pcs", 800, 20);
  ids.kopi = kopi.id;
  ids.susu = susu.id;
  ids.cup = cup.id;

  const p = await api(base, "POST", "/v1/products", { token: owner.token, body: { name: "Es Kopi Susu", unit: "gelas", price: 15000, fixed_hpp: 5000 } });
  assert.equal(p.status, 201, p.text);
  ids.kopiSusu = p.json.product.id;
  assert.equal(p.json.product.hpp, 5000);

  const rec = await api(base, "PUT", `/v1/products/${ids.kopiSusu}/recipe`, {
    token: owner.token,
    body: { yield_qty: 1, waste_pct: 10, items: [{ ingredient_id: ids.kopi, qty: 15 }, { ingredient_id: ids.susu, qty: 150 }, { ingredient_id: ids.cup, qty: 1 }] },
  });
  assert.equal(rec.status, 200, rec.text);
  assert.equal(rec.json.product.hpp, 6160);
  assert.equal(rec.json.product.hpp_source, "recipe");
  assert.equal(rec.json.product.gross_profit, 8840);

  const rec2 = await api(base, "PUT", `/v1/products/${ids.kopiSusu}/recipe`, {
    token: owner.token,
    body: { yield_qty: 1, items: [{ ingredient_id: ids.kopi, qty: 15 }, { ingredient_id: ids.kopi, qty: 1 }] },
  });
  assert.equal(rec2.status, 400);

  const bad = await api(base, "POST", "/v1/products", { token: owner.token, body: { name: "X", unit: "galon", price: 1000 } });
  assert.equal(bad.status, 400);
});

test("inventory: purchases convert units and update ingredient cost", async () => {
  const buy = await api(base, "POST", "/v1/inventory/purchases", { token: owner.token, body: { product_id: ids.kopi, qty: 1, unit: "kg", total_cost: 130000 } });
  assert.equal(buy.status, 201, buy.text);
  assert.equal(buy.json.qty_base, 1000);
  assert.equal(buy.json.unit_cost, 130);
  // Recipe HPP uses the new ingredient cost: (15*130 + 150*20 + 800) * 1.1 = 6325
  const prod = await api(base, "GET", `/v1/products/${ids.kopiSusu}`, { token: owner.token });
  assert.equal(prod.json.product.hpp, 6325);

  await api(base, "POST", "/v1/inventory/purchases", { token: owner.token, body: { product_id: ids.susu, qty: 5000, unit: "ml", total_cost: 100000, expires_at: "2099-01-01" } });
  await api(base, "POST", "/v1/inventory/purchases", { token: owner.token, body: { product_id: ids.cup, qty: 200, unit: "pcs", total_cost: 160000 } });
  // Air mineral: tracked product, fixed HPP.
  const air = await api(base, "POST", "/v1/products", { token: owner.token, body: { name: "Air Mineral", unit: "botol", price: 5000, fixed_hpp: 2500, track_stock: true, min_stock: 4 } });
  ids.air = air.json.product.id;
  const buyAir = await api(base, "POST", "/v1/inventory/purchases", { token: owner.token, body: { product_id: ids.air, qty: 48, unit: "botol", total_cost: 120000 } });
  assert.equal(buyAir.status, 201, buyAir.text);
  assert.equal(buyAir.json.qty_on_hand, 48);

  const mismatch = await api(base, "POST", "/v1/inventory/purchases", { token: owner.token, body: { product_id: ids.kopi, qty: 1, unit: "ml", total_cost: 1000 } });
  assert.equal(mismatch.status, 422);
});

test("sales: HPP snapshot, stock deduction, idempotency, validation", async () => {
  const sale = await api(base, "POST", "/v1/sales", {
    token: owner.token,
    body: { client_id: "sale-1", payment_method: "cash", amount_paid: 50000, items: [{ product_id: ids.kopiSusu, qty: 2 }] },
  });
  assert.equal(sale.status, 201, sale.text);
  const t = sale.json.transaction;
  assert.equal(t.total, 30000);
  assert.equal(t.change, 20000);
  assert.equal(t.items[0].hpp_snapshot, 6325);
  assert.match(t.receipt_no, /^TRX-\d{8}-0001$/);

  // Same client_id returns the same sale, no second stock deduction.
  const again = await api(base, "POST", "/v1/sales", { token: owner.token, body: { client_id: "sale-1", payment_method: "cash", amount_paid: 50000, items: [{ product_id: ids.kopiSusu, qty: 2 }] } });
  assert.equal(again.status, 200);
  assert.equal(again.json.duplicate, true);
  assert.equal(again.json.transaction.id, t.id);

  // Stock: kopi 1000 - 2*15 = 970; susu 5000 - 300 = 4700; cup 200 - 2 = 198.
  const inv = await api(base, "GET", "/v1/inventory", { token: owner.token });
  const byId = Object.fromEntries(inv.json.inventory.map((r) => [r.id, r.qty_on_hand]));
  assert.equal(byId[ids.kopi], 970);
  assert.equal(byId[ids.susu], 4700);
  assert.equal(byId[ids.cup], 198);

  // Wrong payment amount.
  const short = await api(base, "POST", "/v1/sales", { token: owner.token, body: { payment_method: "cash", amount_paid: 10000, items: [{ product_id: ids.kopiSusu, qty: 2 }] } });
  assert.equal(short.status, 422);
  // Ingredient cannot be sold.
  const ingSale = await api(base, "POST", "/v1/sales", { token: owner.token, body: { payment_method: "cash", amount_paid: 10000, items: [{ product_id: ids.kopi, qty: 1 }] } });
  assert.equal(ingSale.status, 422);
});

test("sales: unpaid is not cash and deducts tracked product stock", async () => {
  const s = await api(base, "POST", "/v1/sales", { token: owner.token, body: { payment_method: "unpaid", items: [{ product_id: ids.air, qty: 1 }] } });
  assert.equal(s.status, 201, s.text);
  assert.equal(s.json.transaction.is_paid, false);
  assert.equal(s.json.transaction.amount_paid, 0);
  const prod = await api(base, "GET", `/v1/products/${ids.air}`, { token: owner.token });
  assert.equal(prod.json.product.stock, 47);
});

test("sales: void reverses stock, keeps audit, owner only", async () => {
  const s = await api(base, "POST", "/v1/sales", { token: owner.token, body: { payment_method: "qris", items: [{ product_id: ids.kopiSusu, qty: 1 }] } });
  assert.equal(s.status, 201, s.text);
  const voided = await api(base, "POST", `/v1/sales/${s.json.transaction.id}/void`, { token: owner.token, body: { reason: "Salah input" } });
  assert.equal(voided.status, 200, voided.text);
  assert.equal(voided.json.transaction.status, "voided");
  // Stock lives on the ingredient: 1000 bought - 30 sold = 970 after the reversal.
  const ing = await api(base, "GET", `/v1/products/${ids.kopi}`, { token: owner.token });
  assert.equal(ing.json.product.stock, 970);
  const twice = await api(base, "POST", `/v1/sales/${s.json.transaction.id}/void`, { token: owner.token, body: { reason: "Ulangi" } });
  assert.equal(twice.status, 409);
  const logs = srv.db.prepare("SELECT action FROM audit_logs WHERE business_id = ? AND action = 'sale.void'").all((await api(base, "GET", "/v1/auth/me", { token: owner.token })).json.business.id);
  assert.equal(logs.length, 1);
});

test("expenses and closing: cash position, difference note, day lock", async () => {
  const cats = await api(base, "GET", "/v1/categories?kind=expense", { token: owner.token });
  const catId = cats.json.categories[0].id;
  const e1 = await api(base, "POST", "/v1/expenses", { token: owner.token, body: { amount: 10000, category_id: catId, paid_from: "till", note: "Beli es" } });
  assert.equal(e1.status, 201, e1.text);
  const e2 = await api(base, "POST", "/v1/expenses", { token: owner.token, body: { amount: 5000, category_id: catId, paid_from: "other", note: "Beli gas pakai tabungan" } });
  assert.equal(e2.status, 201, e2.text);

  const prev = await api(base, "GET", `/v1/closings/preview?date=${dateToday}`, { token: owner.token });
  assert.equal(prev.status, 200, prev.text);
  assert.equal(prev.json.already_closed, false);
  assert.equal(prev.json.opening_cash, 0);
  assert.equal(prev.json.cash_sales, 30000);
  assert.equal(prev.json.cash_expenses, 10000);
  assert.equal(prev.json.expected_cash, 20000);

  const noNote = await api(base, "POST", "/v1/closings", { token: owner.token, body: { business_date: dateToday, counted_cash: 18000 } });
  assert.equal(noNote.status, 422);
  const close = await api(base, "POST", "/v1/closings", { token: owner.token, body: { business_date: dateToday, counted_cash: 18000, note: "Selisih kecil" } });
  assert.equal(close.status, 201, close.text);
  assert.equal(close.json.closing.expected_cash, 20000);
  assert.equal(close.json.closing.difference, -2000);
  assert.equal(close.json.closing.within_tolerance, true);
  const dupClose = await api(base, "POST", "/v1/closings", { token: owner.token, body: { business_date: dateToday, counted_cash: 20000 } });
  assert.equal(dupClose.status, 409);

  // Closed day is locked for new records.
  const locked = await api(base, "POST", "/v1/sales", { token: owner.token, body: { payment_method: "cash", amount_paid: 20000, business_date: dateToday, items: [{ product_id: ids.kopiSusu, qty: 1 }] } });
  assert.equal(locked.status, 403);
  const lockedExp = await api(base, "POST", "/v1/expenses", { token: owner.token, body: { amount: 1000, business_date: dateToday } });
  assert.equal(lockedExp.status, 403);
});

test("reports: summary excludes void, CSV export works", async () => {
  const r = await api(base, "GET", `/v1/reports/summary?from=${dateToday}&to=${dateToday}`, { token: owner.token });
  assert.equal(r.status, 200, r.text);
  const s = r.json.summary;
  assert.equal(s.sales_total, 35000); // 30.000 cash + 5.000 unpaid; void 15.000 excluded
  assert.equal(s.unpaid_total, 5000);
  assert.equal(s.cash_sales, 30000);
  assert.equal(s.cogs_total, 6325 * 2 + 2500);
  assert.equal(s.expenses_total, 15000);
  assert.equal(s.estimated_profit, 35000 - 15150 - 15000);
  assert.equal(r.json.top_products[0].name, "Es Kopi Susu");

  const csv = await api(base, "GET", `/v1/reports/export.csv?type=sales&from=${dateToday}&to=${dateToday}`, { token: owner.token });
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get("content-type"), /text\/csv/);
  assert.match(csv.text, /nomor_struk/);
  assert.match(csv.text, /TRX-/);

  const dash = await api(base, "GET", "/v1/dashboard", { token: owner.token });
  assert.equal(dash.status, 200, dash.text);
  assert.equal(dash.json.today.sales_total, 35000);
  assert.equal(dash.json.drawer.expected_cash, 20000);
  assert.equal(dash.json.drawer.closed_today, true);
});

test("business isolation: other business cannot touch data", async () => {
  const other = await createOwner(base, { phone: "083333333333", name: "Pak Hadi", business: "Dapur Pak Hadi" });
  const patch = await api(base, "PATCH", `/v1/products/${ids.kopiSusu}`, { token: other.token, body: { price: 1 } });
  assert.equal(patch.status, 404);
  const sale = await api(base, "POST", "/v1/sales", { token: other.token, body: { payment_method: "qris", items: [{ product_id: ids.kopiSusu, qty: 1 }] } });
  assert.equal(sale.status, 400);
  const list = await api(base, "GET", "/v1/products", { token: other.token });
  assert.equal(list.json.products.length, 0);
  const ins = await api(base, "GET", "/v1/insights", { token: other.token });
  assert.equal(ins.json.cards.some((c) => c.id === "profit-today"), true);
  assert.equal(ins.json.cards.find((c) => c.id === "profit-today").data_refs.sales_total, 0);
});

test("RBAC: cashier can sell but cannot see reports, insights, or edit products", async () => {
  const m = await api(base, "POST", "/v1/business/members", { token: owner.token, body: { phone: "082222222222", name: "Mbak Rina", pin: "5678", role: "cashier" } });
  assert.equal(m.status, 201, m.text);
  const login = await api(base, "POST", "/v1/auth/login", { body: { phone: "082222222222", pin: "5678" } });
  assert.equal(login.status, 200, login.text);
  assert.equal(login.json.role, "cashier");
  const token = login.json.token;

  for (const path of ["/v1/reports/summary", "/v1/insights"]) {
    const r = await api(base, "GET", path, { token });
    assert.equal(r.status, 403, `${path} should be forbidden for cashier`);
  }
  // A cashier can still see the sales list to handle receipts.
  const salesList = await api(base, "GET", "/v1/sales?limit=5", { token });
  assert.equal(salesList.status, 200);
  const edit = await api(base, "PATCH", `/v1/products/${ids.kopiSusu}`, { token, body: { price: 1 } });
  assert.equal(edit.status, 403);
  const tomorrow = new Date(new Date(`${dateToday}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);
  const sale = await api(base, "POST", "/v1/sales", { token, body: { business_date: tomorrow, payment_method: "qris", items: [] } });
  assert.equal(sale.status, 422, "cashier passes auth and role check; empty cart fails validation");
  const voidAttempt = await api(base, "POST", "/v1/sales/nope/void", { token, body: { reason: "coba" } });
  assert.equal(voidAttempt.status, 403);
  const members = await api(base, "GET", "/v1/business/members", { token });
  assert.equal(members.status, 403);
});

test("insights, copilot, simulator, dead stock", async () => {
  const ins = await api(base, "GET", "/v1/insights", { token: owner.token });
  assert.equal(ins.status, 200);
  assert.ok(ins.json.cards.length > 0);
  assert.ok(ins.json.cards.some((c) => c.type === "product"));

  const c1 = await api(base, "POST", "/v1/copilot", { token: owner.token, body: { question: "Berapa keuntungan saya hari ini?" } });
  assert.equal(c1.status, 200, c1.text);
  assert.match(c1.json.answer, /Estimasi laba hari ini/);
  assert.equal(c1.json.source, "rules");
  assert.equal(c1.json.facts.sales_total, 35000);
  const c2 = await api(base, "POST", "/v1/copilot", { token: owner.token, body: { question: "Produk mana yang paling menguntungkan?" } });
  assert.match(c2.json.answer, /Es Kopi Susu/);
  const c3 = await api(base, "POST", "/v1/copilot", { token: owner.token, body: { question: "halo apa kabar" } });
  assert.match(c3.json.answer, /belum paham/i);

  const sim = await api(base, "POST", "/v1/simulator", { token: owner.token, body: { period_days: 30, price_change_pct: 10, volume_change_pct: 0 } });
  assert.equal(sim.status, 200, sim.text);
  assert.equal(sim.json.base.revenue, 35000);
  assert.ok(sim.json.scenario.revenue > sim.json.base.revenue);
  assert.ok(sim.json.scenario.revenue === 38500);

  const ds = await api(base, "GET", "/v1/insights/dead-stock", { token: owner.token });
  assert.equal(ds.status, 200, ds.text);
  assert.ok(Array.isArray(ds.json.slow_moving_products));

  const fb = await api(base, "POST", "/v1/insights/feedback", { token: owner.token, body: { insight_id: "profit-today", result: "helpful" } });
  assert.equal(fb.status, 200);
});

test("logout revokes the token", async () => {
  const tmp = await api(base, "POST", "/v1/auth/login", { body: { phone: owner.phone, pin: owner.pin } });
  const token = tmp.json.token;
  const out = await api(base, "POST", "/v1/auth/logout", { token });
  assert.equal(out.status, 200);
  const me = await api(base, "GET", "/v1/auth/me", { token });
  assert.equal(me.status, 401);
});
