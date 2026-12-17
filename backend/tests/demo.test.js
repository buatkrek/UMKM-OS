import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { startTestServer, api, createOwner } from "./helpers.js";
import { seedDemoData, DEMO, INGREDIENTS, PRODUCTS, ingredientCostAt } from "../src/services/demoSeed.js";
import { computeRecipeHpp } from "../src/lib/hpp.js";
import { addDays } from "../src/lib/dates.js";

const TODAY = "2026-12-17";
const END = DEMO.datasetEnd;
let s;
let demo;
let real;

function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  const count = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let n = 0; n < count; n += 1) {
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + lNameLen + lExtraLen;
    const raw = buf.subarray(start, start + compSize);
    files.set(name, method === 8 ? inflateRawSync(raw) : Buffer.from(raw));
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function sheetNames(files) {
  return [...files.get("xl/workbook.xml").toString("utf8").matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
}
function sheetXml(files, name) {
  const idx = sheetNames(files).indexOf(name);
  return files.get(`xl/worksheets/sheet${idx + 1}.xml`).toString("utf8");
}
const rp = (n) => "Rp " + Math.round(n).toLocaleString("id-ID");

before(async () => {
  s = await startTestServer();
  const seed = seedDemoData(s.db, { today: TODAY });
  assert.equal(seed.from, "2024-01-01");
  assert.equal(seed.to, END);
  const demoLogin = await api(s.base, "POST", "/v1/auth/demo");
  assert.equal(demoLogin.status, 200, demoLogin.text);
  const demoMe = await api(s.base, "GET", "/v1/auth/me", { token: demoLogin.json.token });
  demo = { token: demoLogin.json.token, userId: demoLogin.json.user.id, businessId: demoMe.json.business.id, me: demoMe.json };
  assert.equal(demoMe.json.business.name, "Kedai Rasa Nusantara");
  assert.equal(demoMe.json.business.is_demo, true);
  assert.equal(demoMe.json.role, "owner");
  assert.equal(demoMe.json.today, TODAY);
  real = await createOwner(s.base, { phone: "081111111111", name: "Bu Nyata", business: "Warung Nyata" });
});

after(async () => {
  await s.close();
});

test("demo data: date coverage, volume, and interconnected records", () => {
  const db = s.db;
  const biz = DEMO.businessId;
  const one = (sql, ...args) => Number(Object.values(db.prepare(sql).get(...args))[0]);

  // Coverage: 2024-01-01 to 2026-12-17, no future records, every month has activity.
  const bounds = db.prepare("SELECT MIN(business_date) a, MAX(business_date) b FROM transactions WHERE business_id = ?").get(biz);
  assert.equal(bounds.a, "2024-01-01");
  assert.equal(bounds.b, END);
  assert.equal(one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND business_date > ?", biz, END), 0);
  assert.equal(one("SELECT COUNT(*) n FROM expenses WHERE business_id = ? AND business_date > ?", biz, END), 0);
  assert.equal(one("SELECT COUNT(*) n FROM daily_closings WHERE business_id = ? AND business_date >= ?", biz, END), 0, "final day stays open");
  const months = one("SELECT COUNT(DISTINCT substr(business_date,1,7)) n FROM transactions WHERE business_id = ? AND status = 'completed'", biz);
  assert.equal(months, 36, "all 36 months have transactions");

  // Record counts are rich enough for three years.
  const count = {
    products: one("SELECT COUNT(*) n FROM products WHERE business_id = ? AND kind = 'product'", biz),
    ingredients: one("SELECT COUNT(*) n FROM products WHERE business_id = ? AND kind = 'ingredient'", biz),
    recipes: one("SELECT COUNT(*) n FROM recipes WHERE business_id = ?", biz),
    categories: one("SELECT COUNT(*) n FROM categories WHERE business_id = ?", biz),
    transactions: one("SELECT COUNT(*) n FROM transactions WHERE business_id = ?", biz),
    completed: one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND status = 'completed'", biz),
    voided: one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND status = 'voided'", biz),
    items: one("SELECT COUNT(*) n FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ?", biz),
    purchases: one("SELECT COUNT(*) n FROM inventory_movements WHERE business_id = ? AND type = 'purchase'", biz),
    movements: one("SELECT COUNT(*) n FROM inventory_movements WHERE business_id = ?", biz),
    expenses: one("SELECT COUNT(*) n FROM expenses WHERE business_id = ?", biz),
    closings: one("SELECT COUNT(*) n FROM daily_closings WHERE business_id = ?", biz),
    waste: one("SELECT COUNT(*) n FROM inventory_movements WHERE business_id = ? AND type = 'waste'", biz),
    opname: one("SELECT COUNT(*) n FROM inventory_movements WHERE business_id = ? AND type = 'opname'", biz),
    audit: one("SELECT COUNT(*) n FROM audit_logs WHERE business_id = ?", biz),
  };
  assert.equal(count.products, 8);
  assert.equal(count.ingredients, 16);
  assert.equal(count.recipes, 7);
  assert.ok(count.categories >= 9);
  assert.ok(count.completed > 15000, "more than 15k completed sales");
  assert.ok(count.voided > 3, "some voided sales exist");
  assert.ok(count.items > 25000);
  assert.ok(count.purchases > 1000);
  assert.ok(count.expenses > 400);
  assert.ok(count.closings > 1000);
  assert.ok(count.waste >= 30);
  assert.ok(count.opname > 100);
  assert.ok(count.audit > 100);

  // Year over year growth in transactions and revenue.
  const yearly = db.prepare("SELECT substr(business_date,1,4) y, COUNT(*) n, SUM(total) rev FROM transactions WHERE business_id = ? AND status = 'completed' GROUP BY y ORDER BY y").all(biz);
  assert.deepEqual(yearly.map((r) => r.y), ["2024", "2025", "2026"]);
  assert.ok(yearly[0].n < yearly[1].n && yearly[1].n < yearly[2].n, "transaction volume grows each year");
  assert.ok(yearly[0].rev < yearly[1].rev && yearly[1].rev < yearly[2].rev, "revenue grows each year");

  // Weekday/weekend pattern and seasonal peak (Ramadan/Lebaran months differ from ordinary months).
  const dowRows = db.prepare("SELECT CAST(strftime('%w', business_date) AS INTEGER) dow, COUNT(*) n FROM transactions WHERE business_id = ? AND status = 'completed' AND substr(business_date,1,4) = '2025' GROUP BY dow").all(biz);
  const dow = Object.fromEntries(dowRows.map((r) => [r.dow, r.n]));
  assert.ok((dow[0] + dow[6]) / 2 > (dow[2] + dow[3]) / 2, "weekend days sell more than midweek days on average");
  const ramadan2025 = one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND status = 'completed' AND business_date BETWEEN '2025-03-01' AND '2025-03-28'", biz);
  const normal2025 = one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND status = 'completed' AND business_date BETWEEN '2025-05-01' AND '2025-05-28'", biz);
  assert.ok(ramadan2025 > normal2025, "Ramadan period shows a seasonal increase");

  // No orphaned records.
  const orphans = {
    itemsNoTx: one("SELECT COUNT(*) n FROM transaction_items ti LEFT JOIN transactions t ON t.id = ti.transaction_id WHERE t.id IS NULL OR t.business_id != ?", biz),
    itemsNoProduct: one("SELECT COUNT(*) n FROM transaction_items ti LEFT JOIN products p ON p.id = ti.product_id WHERE p.id IS NULL"),
    txNoUser: one("SELECT COUNT(*) n FROM transactions t LEFT JOIN users u ON u.id = t.created_by WHERE t.business_id = ? AND u.id IS NULL", biz),
    txNoOutlet: one("SELECT COUNT(*) n FROM transactions t LEFT JOIN outlets o ON o.id = t.outlet_id WHERE t.business_id = ? AND (o.id IS NULL OR o.business_id != ?)", biz, biz),
    expNoCat: one("SELECT COUNT(*) n FROM expenses e LEFT JOIN categories c ON c.id = e.category_id WHERE e.business_id = ? AND (e.category_id IS NULL OR c.id IS NULL OR c.business_id != ?)", biz, biz),
    movNoProduct: one("SELECT COUNT(*) n FROM inventory_movements m LEFT JOIN products p ON p.id = m.product_id WHERE m.business_id = ? AND (p.id IS NULL OR p.business_id != ?)", biz, biz),
    recipeItemNoIngredient: one("SELECT COUNT(*) n FROM recipe_items ri LEFT JOIN products p ON p.id = ri.ingredient_id WHERE p.kind != 'ingredient'"),
    recipeNoProduct: one("SELECT COUNT(*) n FROM recipes r LEFT JOIN products p ON p.id = r.product_id WHERE p.id IS NULL AND r.business_id = ?", biz),
    closingNoOutlet: one("SELECT COUNT(*) n FROM daily_closings c LEFT JOIN outlets o ON o.id = c.outlet_id WHERE c.business_id = ? AND o.id IS NULL", biz),
    txOtherBusinessProduct: one("SELECT COUNT(*) n FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id JOIN products p ON p.id = ti.product_id WHERE t.business_id = ? AND p.business_id != ?", biz, biz),
  };
  for (const [k, v] of Object.entries(orphans)) assert.equal(v, 0, `no orphans: ${k}`);

  // No duplicate receipt numbers and every product has a recipe (except the tracked bottled drink).
  assert.equal(one("SELECT COUNT(*) - COUNT(DISTINCT receipt_no) n FROM transactions WHERE business_id = ?", biz), 0);
  assert.equal(one("SELECT COUNT(*) n FROM products p WHERE p.business_id = ? AND p.kind = 'product' AND p.hpp_mode = 'recipe' AND NOT EXISTS (SELECT 1 FROM recipes r WHERE r.product_id = p.id)", biz), 0);
});

test("demo data: sales totals, HPP snapshots, stock ledger, and closing cash reconcile", () => {
  const db = s.db;
  const biz = DEMO.businessId;
  const one = (sql, ...args) => Number(Object.values(db.prepare(sql).get(...args))[0]);

  // Transaction totals = sum of line items minus discount; cash paid/change are consistent.
  assert.equal(one("SELECT COUNT(*) n FROM transactions t WHERE t.business_id = ? AND t.status = 'completed' AND t.subtotal != (SELECT COALESCE(SUM(line_total),0) FROM transaction_items ti WHERE ti.transaction_id = t.id)", biz), 0);
  assert.equal(one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND total != subtotal - discount_total", biz), 0);
  assert.equal(one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND (total < 0 OR discount_total < 0 OR discount_total > subtotal)", biz), 0);
  assert.equal(one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND payment_method = 'cash' AND amount_paid < total", biz), 0);
  assert.equal(one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND payment_method = 'cash' AND change != amount_paid - total", biz), 0);
  assert.equal(one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND payment_method = 'unpaid' AND (is_paid != 0 OR amount_paid != 0)", biz), 0);
  assert.ok(one("SELECT COUNT(DISTINCT payment_method) n FROM transactions WHERE business_id = ?", biz) >= 4, "several payment methods are used");

  // Historical HPP: every sale line snapshot equals the recipe HPP at the sale date's ingredient costs.
  const ingKeyById = Object.fromEntries(db.prepare("SELECT id, name FROM products WHERE business_id = ? AND kind = 'ingredient'").all(biz).map((r) => [r.id, INGREDIENTS.find((i) => i.name === r.name).key]));
  const productKeyById = Object.fromEntries(db.prepare("SELECT id, name FROM products WHERE business_id = ? AND kind = 'product'").all(biz).map((r) => [r.id, PRODUCTS.find((p) => p.name === r.name).key]));
  const recipes = {};
  for (const p of PRODUCTS.filter((x) => x.recipe.length)) {
    const pid = db.prepare("SELECT id FROM products WHERE business_id = ? AND name = ?").get(biz, p.name).id;
    const rows = db.prepare("SELECT ingredient_id, qty FROM recipe_items WHERE recipe_id = (SELECT id FROM recipes WHERE product_id = ?)").all(pid);
    recipes[productKeyById[pid]] = { waste: p.waste, items: rows.map((r) => [ingKeyById[r.ingredient_id], Number(r.qty)]) };
  }
  const lines = db.prepare("SELECT ti.product_id, ti.qty, ti.hpp_snapshot, t.business_date FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ? ORDER BY t.business_date LIMIT 4000").all(biz);
  let checked = 0;
  for (const line of lines) {
    const key = productKeyById[line.product_id];
    const rec = recipes[key];
    if (!rec) {
      assert.equal(line.hpp_snapshot, 2500, "fixed HPP product uses its fixed HPP");
      checked += 1;
      continue;
    }
    const expected = computeRecipeHpp({
      items: rec.items.map(([k, q]) => ({ qty: q, unitCost: ingredientCostAt(k, line.business_date) })),
      wastePct: rec.waste,
      yieldQty: 1,
    });
    assert.equal(line.hpp_snapshot, expected, `HPP snapshot for ${key} on ${line.business_date}`);
    checked += 1;
  }
  assert.ok(checked > 3000);

  // Historical snapshots change as ingredient costs rise (they are not current prices).
  const nasi = db.prepare("SELECT DISTINCT ti.hpp_snapshot v FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ? AND ti.name_snapshot = 'Nasi Ayam' ORDER BY v").all(biz).map((r) => r.v);
  assert.ok(nasi.length >= 4, "Nasi Ayam HPP differs across periods");
  assert.ok(nasi[0] < nasi[nasi.length - 1], "HPP rises over the years with ingredient costs");

  // Stock ledger: sale movements equal recipe usage from completed and voided lines; stock never negative.
  for (const ing of INGREDIENTS) {
    const pid = db.prepare("SELECT id FROM products WHERE business_id = ? AND name = ?").get(biz, ing.name).id;
    const usedFromLines = one(
      `SELECT COALESCE(SUM(ti.qty * ri.qty), 0) n FROM transaction_items ti
       JOIN transactions t ON t.id = ti.transaction_id
       JOIN recipe_items ri ON ri.ingredient_id = ? AND ri.recipe_id = (SELECT id FROM recipes WHERE product_id = ti.product_id)
       WHERE t.business_id = ?`,
      pid, biz
    );
    const usedFromMovements = one("SELECT COALESCE(-SUM(qty_delta), 0) n FROM inventory_movements WHERE business_id = ? AND product_id = ? AND type = 'sale'", biz, pid);
    assert.ok(Math.abs(usedFromLines - usedFromMovements) < 0.01, `${ing.name}: sale movements match recipe usage (${usedFromLines} vs ${usedFromMovements})`);
  }
  // Waste movements reduce stock and have a reason.
  assert.equal(one("SELECT COUNT(*) n FROM inventory_movements WHERE business_id = ? AND type = 'waste' AND (qty_delta >= 0 OR reason IS NULL OR reason = '')", biz), 0);
  assert.equal(one("SELECT COUNT(*) n FROM inventory_movements WHERE business_id = ? AND type = 'opname' AND ref_type != 'opname'", biz), 0);
  assert.equal(one("SELECT COUNT(*) n FROM inventory_movements WHERE business_id = ? AND type NOT IN ('purchase','sale','sale_reversal','opname','waste','adjustment')", biz), 0);
  // Net stock for every product/ingredient is non-negative.
  const negatives = db.prepare("SELECT p.name, SUM(m.qty_delta) q FROM inventory_movements m JOIN products p ON p.id = m.product_id WHERE m.business_id = ? GROUP BY p.id HAVING q < -0.0001").all(biz);
  assert.deepEqual(negatives, [], "no negative stock");
  // Closed days: every completed sale/waste/opname date before the end date is closed (no entries after closing).
  assert.equal(one("SELECT COUNT(*) n FROM transactions t WHERE t.business_id = ? AND t.business_date < ? AND NOT EXISTS (SELECT 1 FROM daily_closings c WHERE c.business_id = t.business_id AND c.business_date = t.business_date)", biz, END), 0);

  // Daily closing cash: opening -> expected = opening + cash sales - cash expenses -> counted -> next opening.
  const closings = db.prepare("SELECT * FROM daily_closings WHERE business_id = ? ORDER BY business_date").all(biz);
  const cashSalesStmt = db.prepare("SELECT COALESCE(SUM(total), 0) n FROM transactions WHERE business_id = ? AND business_date = ? AND status = 'completed' AND payment_method = 'cash' AND is_paid = 1");
  const cashExpStmt = db.prepare("SELECT COALESCE(SUM(amount), 0) n FROM expenses WHERE business_id = ? AND business_date = ? AND status = 'recorded' AND paid_from = 'till'");
  let opening = 0;
  let prevDate = null;
  let diffsOverTolerance = 0;
  for (const c of closings) {
    if (prevDate) assert.equal(c.business_date, addDays(prevDate, 1), "closings cover every consecutive day");
    const sales = Number(cashSalesStmt.get(biz, c.business_date).n);
    const exps = Number(cashExpStmt.get(biz, c.business_date).n);
    assert.equal(c.opening_cash, opening, `opening cash ${c.business_date}`);
    assert.equal(c.expected_cash, opening + sales - exps, `expected cash ${c.business_date}`);
    assert.equal(c.difference, c.counted_cash - c.expected_cash, `difference ${c.business_date}`);
    assert.ok(c.counted_cash >= 0);
    if (Math.abs(c.difference) > 10000) diffsOverTolerance += 1;
    opening = c.counted_cash;
    prevDate = c.business_date;
  }
  assert.equal(closings.length, 1081);
  assert.ok(diffsOverTolerance >= 5, "some days show real cash differences above tolerance");
  assert.equal(db.prepare("SELECT difference FROM daily_closings WHERE business_id = ? ORDER BY business_date DESC LIMIT 1").get(biz).difference, 0, "last closing is balanced");

  // Expenses: all recorded, positive, inside the date range.
  assert.equal(one("SELECT COUNT(*) n FROM expenses WHERE business_id = ? AND (status != 'recorded' OR amount <= 0 OR business_date < '2024-01-01' OR business_date > ?)", biz, END), 0);
  assert.ok(one("SELECT COUNT(DISTINCT category_id) n FROM expenses WHERE business_id = ?", biz) >= 4, "expenses span several categories");
});

test("demo analytics, simulator, dead stock, and Excel export agree with the database", async () => {
  const db = s.db;
  const biz = DEMO.businessId;
  const one = (sql, ...args) => Number(Object.values(db.prepare(sql).get(...args))[0]);
  const dbSummary = (from, to) => {
    const revenue = one("SELECT COALESCE(SUM(total),0) n FROM transactions WHERE business_id = ? AND status = 'completed' AND business_date BETWEEN ? AND ?", biz, from, to);
    const cogs = one("SELECT COALESCE(SUM(ROUND(ti.hpp_snapshot * ti.qty)),0) n FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ? AND t.status = 'completed' AND t.business_date BETWEEN ? AND ?", biz, from, to);
    const expenses = one("SELECT COALESCE(SUM(amount),0) n FROM expenses WHERE business_id = ? AND status = 'recorded' AND business_date BETWEEN ? AND ?", biz, from, to);
    const count = one("SELECT COUNT(*) n FROM transactions WHERE business_id = ? AND status = 'completed' AND business_date BETWEEN ? AND ?", biz, from, to);
    return { revenue, cogs, gross_profit: revenue - cogs, expenses, net_profit: revenue - cogs - expenses, count };
  };

  // 2025 full year via Analytics API equals SQL.
  const rep = (await api(s.base, "GET", "/v1/analytics/report?period=year&date=2025-06-15&compare=year_ago", { token: demo.token })).json;
  const exp2025 = dbSummary("2025-01-01", "2025-12-31");
  const exp2024 = dbSummary("2024-01-01", "2024-12-31");
  assert.equal(rep.period_a.from, "2025-01-01");
  assert.equal(rep.period_a.to, "2025-12-31");
  assert.equal(rep.summary.revenue, exp2025.revenue);
  assert.equal(rep.summary.cogs, exp2025.cogs);
  assert.equal(rep.summary.gross_profit, exp2025.gross_profit);
  assert.equal(rep.summary.operating_expenses, exp2025.expenses);
  assert.equal(rep.summary.net_profit, exp2025.net_profit);
  assert.equal(rep.summary.transaction_count, exp2025.count);
  assert.equal(rep.comparison_summary.revenue, exp2024.revenue);
  assert.equal(rep.comparison_summary.net_profit, exp2024.net_profit);
  assert.ok(rep.comparison_summary.net_profit < rep.summary.net_profit, "2025 net profit is higher than 2024");
  assert.equal(rep.changes.revenue.delta, exp2025.revenue - exp2024.revenue);

  // Custom range full year (the API limit is 366 days): 2025 matches SQL.
  const custom = (await api(s.base, "GET", "/v1/analytics/report?period=custom&from=2025-01-01&to=2025-12-31&compare=previous", { token: demo.token })).json;
  assert.equal(custom.period_a.from, "2025-01-01");
  assert.equal(custom.summary.revenue, exp2025.revenue);
  assert.equal(custom.summary.net_profit, exp2025.net_profit);
  // A range longer than 366 days is rejected cleanly.
  const tooLong = await api(s.base, "GET", "/v1/analytics/report?period=custom&from=2024-01-01&to=2026-12-17", { token: demo.token });
  assert.equal(tooLong.status, 400);
  const tooLongExport = await fetch(`${s.base}/v1/analytics/export.xlsx?period=custom&from=2024-01-01&to=2026-12-17`, { headers: { Authorization: `Bearer ${demo.token}` } });
  assert.equal(tooLongExport.status, 400);

  // Excel export of 2025 with year-ago comparison matches the Analytics report.
  const q = "period=year&date=2025-06-15&compare=year_ago";
  const rep25 = (await api(s.base, "GET", `/v1/analytics/report?${q}`, { token: demo.token })).json;
  const bin = await fetch(`${s.base}/v1/analytics/export.xlsx?${q}`, { headers: { Authorization: `Bearer ${demo.token}` } });
  assert.equal(bin.status, 200);
  const buf = Buffer.from(await bin.arrayBuffer());
  assert.ok(buf.length > 20000, "workbook has substantial data");
  assert.match(bin.headers.get("content-disposition"), /UMKM-OS-Analytics-2025-01-01-to-2025-12-31-vs-2024-01-01-to-2024-12-31\.xlsx/);
  const files = unzip(buf);
  assert.deepEqual(sheetNames(files), ["Executive Summary", "Daily Breakdown", "Transactions", "Sales Items", "Expenses", "Product Performance", "Period Comparison"]);
  const exec = sheetXml(files, "Executive Summary");
  assert.equal(rep25.summary.revenue, exp2025.revenue);
  assert.ok(exec.includes(`<v>${exp2025.revenue}</v>`));
  assert.ok(exec.includes(`<v>${exp2025.cogs}</v>`));
  assert.ok(exec.includes(`<v>${exp2025.net_profit}</v>`));
  assert.ok(exec.includes(`<v>${exp2025.expenses}</v>`));
  assert.ok(exec.includes(`<v>${exp2025.count}</v>`));
  const txSheet = sheetXml(files, "Transactions");
  assert.ok((txSheet.match(/<row /g) || []).length > 5000, "transactions sheet lists the year's sales");
  const itemsSheet = sheetXml(files, "Sales Items");
  // Historical HPP: early 2024 snapshot (Nasi Ayam 2024 HPP) and later 2025 snapshot both appear.
  assert.ok(itemsSheet.includes("Historical HPP (unit)"));
  const perfSheet = sheetXml(files, "Product Performance");
  assert.ok(perfSheet.includes("Nasi Ayam"));
  assert.ok(perfSheet.includes("Mie Goreng"));
  const cmpSheet = sheetXml(files, "Period Comparison");
  assert.ok(cmpSheet.includes("2024-01-01 to 2024-12-31"));

  // Simulator uses demo data and reacts to inputs.
  const sim = (await api(s.base, "POST", "/v1/simulator", { token: demo.token, body: { period_days: 30 } })).json;
  // Existing simulator rule: from = today - period_days (inclusive), so period_days=30 covers 31 business days.
  const base30 = dbSummary(addDays(TODAY, -30), TODAY);
  assert.equal(sim.base.revenue, base30.revenue);
  assert.equal(sim.base.estimated_profit, base30.net_profit);
  const simUp = (await api(s.base, "POST", "/v1/simulator", { token: demo.token, body: { period_days: 30, price_change_pct: 10 } })).json;
  assert.ok(simUp.scenario.revenue > sim.base.revenue, "price increase raises projected revenue");
  assert.ok(simUp.scenario.estimated_profit > sim.base.estimated_profit);

  // Dead Stock Rescue returns demo-only inventory items.
  const ds = (await api(s.base, "GET", "/v1/insights/dead-stock", { token: demo.token })).json;
  assert.ok(Array.isArray(ds.slow_moving_products) && Array.isArray(ds.expiring_lots) && Array.isArray(ds.slow_ingredients));
  const demoProductIds = new Set(db.prepare("SELECT id FROM products WHERE business_id = ?").all(biz).map((r) => r.id));
  for (const item of [...ds.slow_moving_products, ...ds.expiring_lots, ...ds.slow_ingredients]) {
    assert.ok(demoProductIds.has(item.product_id), "dead stock item belongs to demo business");
  }
  // Existing rule: expiring lots include lots already past expiry (negative days_left) up to 7 days ahead.
  for (const lot of ds.expiring_lots) assert.ok(typeof lot.days_left === "number" && lot.days_left <= 7);
  assert.ok(ds.expiring_lots.length > 0, "demo data has expiring stock lots");
});

test("demo Copilot answers historical questions from real demo data and stays isolated", async () => {
  const db = s.db;
  const biz = DEMO.businessId;
  const one = (sql, ...args) => Number(Object.values(db.prepare(sql).get(...args))[0]);
  const ask = async (question, lang = "id", token = demo.token) => {
    const r = await api(s.base, "POST", "/v1/copilot", { token, body: { question, lang } });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.source, "rules");
    return r.json;
  };
  const summary = (from, to) => {
    const revenue = one("SELECT COALESCE(SUM(total),0) n FROM transactions WHERE business_id = ? AND status = 'completed' AND business_date BETWEEN ? AND ?", biz, from, to);
    const cogs = one("SELECT COALESCE(SUM(ROUND(ti.hpp_snapshot * ti.qty)),0) n FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ? AND t.status = 'completed' AND t.business_date BETWEEN ? AND ?", biz, from, to);
    const exp = one("SELECT COALESCE(SUM(amount),0) n FROM expenses WHERE business_id = ? AND status = 'recorded' AND business_date BETWEEN ? AND ?", biz, from, to);
    return { revenue, cogs, profit: revenue - cogs, net: revenue - cogs - exp };
  };
  const productProfit = (from, to) =>
    db.prepare("SELECT ti.name_snapshot name, SUM(ti.qty) qty, SUM(ti.line_total) revenue, SUM(ROUND(ti.hpp_snapshot*ti.qty)) cogs, SUM(ti.line_total - ROUND(ti.hpp_snapshot*ti.qty)) profit FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ? AND t.status = 'completed' AND t.business_date BETWEEN ? AND ? GROUP BY ti.product_id ORDER BY profit DESC").all(biz, from, to).map((r) => ({ ...r, qty: Number(r.qty), revenue: Number(r.revenue), cogs: Number(r.cogs), profit: Number(r.profit) }));

  // 1) Which product generated the highest profit in 2025?
  const top2025 = productProfit("2025-01-01", "2025-12-31")[0];
  const a1 = await ask("Which product generated the highest profit in 2025?", "en");
  assert.equal(a1.facts.products[0].name, top2025.name);
  assert.equal(a1.facts.products[0].profit, top2025.profit);
  assert.equal(a1.facts.period.from, "2025-01-01");
  assert.equal(a1.facts.period.to, "2025-12-31");
  assert.ok(a1.answer.includes(top2025.name) && a1.answer.includes(rp(top2025.profit)));
  assert.match(a1.answer, /Most profitable products for in 2025|in 2025/);

  // 2) Revenue change between 2024 and 2025.
  const s24 = summary("2024-01-01", "2024-12-31");
  const s25 = summary("2025-01-01", "2025-12-31");
  const a2 = await ask("How did revenue change between 2024 and 2025?", "en");
  assert.equal(a2.facts.intent, "year_compare");
  assert.equal(a2.facts.earlier.revenue, s24.revenue);
  assert.equal(a2.facts.later.revenue, s25.revenue);
  assert.equal(a2.facts.earlier.net_profit, s24.net);
  assert.equal(a2.facts.later.net_profit, s25.net);
  assert.ok(a2.answer.includes(rp(s25.revenue)) && a2.answer.includes(rp(s24.revenue)));
  const a2id = await ask("Bagaimana perubahan omzet antara 2024 dan 2025?", "id");
  assert.equal(a2id.facts.intent, "year_compare");
  assert.ok(a2id.answer.includes(rp(s25.revenue)) && a2id.facts.revenue_change_pct === a2.facts.revenue_change_pct);

  // 3) Month with the highest net profit.
  const monthly = db
    .prepare(
      `SELECT m, SUM(rev) - SUM(cogs) - SUM(exp) AS net FROM (
         SELECT substr(t.business_date,1,7) m, SUM(t.total) rev, 0 cogs, 0 exp FROM transactions t WHERE t.business_id = ? AND t.status = 'completed' GROUP BY m
         UNION ALL
         SELECT substr(t.business_date,1,7) m, 0, SUM(ROUND(ti.hpp_snapshot*ti.qty)), 0 FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ? AND t.status = 'completed' GROUP BY m
         UNION ALL
         SELECT substr(e.business_date,1,7) m, 0, 0, SUM(e.amount) FROM expenses e WHERE e.business_id = ? AND e.status = 'recorded' GROUP BY m
       ) GROUP BY m ORDER BY net DESC`
    )
    .all(biz, biz, biz)
    .map((r) => ({ month: r.m, net: Number(r.net) }));
  const a3 = await ask("Which month had the highest net profit?", "en");
  assert.equal(a3.facts.intent, "best_month");
  assert.equal(a3.facts.top[0].month, monthly[0].month);
  assert.equal(a3.facts.top[0].net_profit, monthly[0].net);
  assert.ok(a3.answer.includes(rp(monthly[0].net)));

  // 4) Ingredients with the highest cost increases (last 12 months of purchases).
  const firstLast = db
    .prepare(
      `SELECT p.name, p.unit,
        (SELECT unit_cost FROM inventory_movements m WHERE m.business_id = ? AND m.product_id = p.id AND m.type = 'purchase' AND m.business_date BETWEEN ? AND ? ORDER BY m.business_date ASC, m.created_at ASC LIMIT 1) first_cost,
        (SELECT unit_cost FROM inventory_movements m WHERE m.business_id = ? AND m.product_id = p.id AND m.type = 'purchase' AND m.business_date BETWEEN ? AND ? ORDER BY m.business_date DESC, m.created_at DESC LIMIT 1) last_cost,
        (SELECT business_date FROM inventory_movements m WHERE m.business_id = ? AND m.product_id = p.id AND m.type = 'purchase' AND m.business_date BETWEEN ? AND ? ORDER BY m.business_date ASC, m.created_at ASC LIMIT 1) first_date,
        (SELECT business_date FROM inventory_movements m WHERE m.business_id = ? AND m.product_id = p.id AND m.type = 'purchase' AND m.business_date BETWEEN ? AND ? ORDER BY m.business_date DESC, m.created_at DESC LIMIT 1) last_date
       FROM products p WHERE p.business_id = ? AND p.kind = 'ingredient'`
    )
    .all(biz, "2025-12-17", TODAY, biz, "2025-12-17", TODAY, biz, "2025-12-17", TODAY, biz, "2025-12-17", TODAY, biz)
    .filter((r) => r.first_date && r.last_date && r.first_date !== r.last_date && r.first_cost > 0)
    .map((r) => ({ ...r, pct: Math.round(((r.last_cost - r.first_cost) / r.first_cost) * 1000) / 10 }))
    .sort((a, b) => b.pct - a.pct);
  const a4 = await ask("Which ingredients have the highest cost increases?", "en");
  assert.equal(a4.facts.intent, "ingredient_cost_increase");
  assert.equal(a4.facts.items[0].name, firstLast[0].name);
  assert.equal(a4.facts.items[0].change_pct, firstLast[0].pct);
  assert.ok(a4.facts.items[0].change_pct > 0);
  assert.ok(a4.answer.includes(firstLast[0].name));

  // 5) Products losing profitability: last 90 days vs previous 90 days.
  const curr = { from: "2026-09-19", to: TODAY };
  const prev = { from: "2026-06-21", to: "2026-09-18" };
  const curP = new Map(productProfit(curr.from, curr.to).map((p) => [p.name, p]));
  const prevP = new Map(productProfit(prev.from, prev.to).map((p) => [p.name, p]));
  const declines = [];
  for (const [name, c] of curP) {
    const p = prevP.get(name);
    if (!p) continue;
    const pp = p.profit === 0 ? 0 : Math.round(((c.profit - p.profit) / Math.abs(p.profit)) * 1000) / 10;
    const qp = p.qty === 0 ? 0 : Math.round(((c.qty - p.qty) / p.qty) * 1000) / 10;
    const cm = c.revenue > 0 ? Math.round((c.profit / c.revenue) * 1000) / 10 : null;
    const pm = p.revenue > 0 ? Math.round((p.profit / p.revenue) * 1000) / 10 : null;
    const md = cm !== null && pm !== null ? Math.round((cm - pm) * 10) / 10 : null;
    const declining = c.profit < 0 || (p.profit > 0 && pp <= -8) || (p.qty > 0 && qp <= -10) || (md !== null && md <= -2);
    if (declining) declines.push({ name, profit: c.profit, prevProfit: p.profit, qty: c.qty, prevQty: p.qty });
  }
  declines.sort((x, y) => x.profit - x.prevProfit - (y.profit - y.prevProfit));
  const a5 = await ask("Which products are losing profitability?", "en");
  assert.equal(a5.facts.intent, "declining_products");
  assert.ok(a5.facts.products.length > 0, "demo data has at least one declining product");
  assert.equal(a5.facts.products.length, Math.min(5, declines.length));
  assert.equal(a5.facts.products[0].name, declines[0].name);
  assert.equal(a5.facts.products[0].profit, declines[0].profit);
  assert.ok(a5.answer.includes(declines[0].name));
  const a5id = await ask("Produk mana yang profitabilitasnya menurun?", "id");
  assert.equal(a5id.facts.intent, "declining_products");
  assert.ok(a5id.answer.includes("profitabilitas menurun"));

  // 6) Actions to improve profit (recommendations clearly labelled, based on recorded data).
  const last30 = summary(addDays(TODAY, -29), TODAY);
  const a6 = await ask("Apa tindakan yang bisa meningkatkan laba?", "id");
  assert.equal(a6.facts.intent, "recommendations");
  assert.equal(a6.facts.base.sales_total, last30.revenue);
  assert.equal(a6.facts.base.estimated_profit, last30.net);
  assert.ok(a6.answer.includes("rekomendasi"));
  assert.ok(a6.answer.includes(rp(last30.net)));
  assert.ok(a6.facts.tips_count >= 1);
  const a6en = await ask("What business actions could improve profit?", "en");
  assert.equal(a6en.facts.intent, "recommendations");
  assert.ok(a6en.answer.includes("recommendations"));

  // 7) This year compared with last year (year to date).
  const ytdCur = summary("2026-01-01", TODAY);
  const ytdPrev = summary("2025-01-01", "2025-12-17");
  const a7 = await ask("How does this year's performance compare with last year?", "en");
  assert.equal(a7.facts.intent, "yoy_compare");
  assert.equal(a7.facts.current.sales_total, ytdCur.revenue);
  assert.equal(a7.facts.current.estimated_profit, ytdCur.net);
  assert.equal(a7.facts.previous.sales_total, ytdPrev.revenue);
  assert.equal(a7.facts.previous.estimated_profit, ytdPrev.net);
  assert.equal(a7.facts.current.range.from, "2026-01-01");
  assert.equal(a7.facts.previous.range.to, "2025-12-17");
  assert.ok(a7.answer.includes(rp(ytdCur.revenue)) && a7.answer.includes(rp(ytdPrev.revenue)));

  // Existing intents still work (no regression).
  const old1 = await ask("Berapa keuntungan saya hari ini?", "id");
  assert.equal(old1.facts.period_days, 1);
  assert.ok(old1.answer.includes("Estimasi laba hari ini"));
  const old2 = await ask("Produk mana yang paling menguntungkan?", "id");
  assert.ok(old2.facts.products.length >= 1);
  const old3 = await ask("Berapa pengeluaran bulan ini?", "id");
  assert.equal(old3.facts.period_days, 30);
  assert.ok(typeof old3.facts.total === "number");
  const old4 = await ask("Produk apa yang laku tahun 2025?", "id");
  assert.equal(old4.facts.period.from, "2025-01-01");
  assert.equal(old4.facts.products[0].name, top2025.name);
  const unknown = await ask("Siapa presiden pertama Amerika?", "id");
  assert.equal(unknown.facts.understood, false);

  // Isolation: another owner asking the same question gets answers from their own (empty) data only.
  const other = await ask("Which product generated the highest profit in 2025?", "en", real.token);
  assert.deepEqual(other.facts.products, []);
  assert.ok(!other.answer.includes("Nasi Ayam"));
  const otherCompare = await ask("How did revenue change between 2024 and 2025?", "en", real.token);
  assert.equal(otherCompare.facts.later.revenue, 0);
  assert.equal(otherCompare.facts.earlier.revenue, 0);
  // Cashier cannot use Copilot.
  const reg = await api(s.base, "POST", "/v1/auth/register", { body: { phone: "083333333333", name: "Kasir Demo", pin: "4321" } });
  assert.equal(reg.status, 201);
  const add = await api(s.base, "POST", "/v1/business/members", { token: demo.token, body: { name: "Kasir Demo", phone: "083333333333", pin: "4321" } });
  assert.equal(add.status, 201);
  const cashier = (await api(s.base, "POST", "/v1/auth/login", { body: { phone: "083333333333", pin: "4321" } })).json;
  const denied = await api(s.base, "POST", "/v1/copilot", { token: cashier.token, body: { question: "profit?" } });
  assert.equal(denied.status, 403);
});

test("demo isolation and reset: demo-only data, reproducible reset, real business untouched", async () => {
  const db = s.db;
  // Real business records something first.
  const realProd = (await api(s.base, "POST", "/v1/products", { token: real.token, body: { name: "Produk Nyata", price: 30000, unit: "porsi", fixed_hpp: 10000 } })).json.product;
  const realToday = (await api(s.base, "GET", "/v1/auth/me", { token: real.token })).json.today;
  const realSale = await api(s.base, "POST", "/v1/sales", { token: real.token, body: { business_date: realToday, payment_method: "cash", amount_paid: 30000, items: [{ product_id: realProd.id, qty: 1 }] } });
  assert.equal(realSale.status, 201);
  const realBefore = db.prepare("SELECT (SELECT COUNT(*) FROM transactions WHERE business_id = ?) tx, (SELECT COUNT(*) FROM products WHERE business_id = ?) products, (SELECT COUNT(*) FROM users WHERE id = ?) users").get(real.userId === undefined ? "" : db.prepare("SELECT business_id FROM business_members WHERE user_id = ?").get(real.userId).business_id, db.prepare("SELECT business_id FROM business_members WHERE user_id = ?").get(real.userId).business_id, real.userId);
  const realBizId = db.prepare("SELECT business_id FROM business_members WHERE user_id = ?").get(real.userId).business_id;

  // Real owner sees no demo data and cannot reset demo or use demo endpoints on their business.
  const realSales = await api(s.base, "GET", "/v1/sales?limit=200", { token: real.token });
  assert.ok(realSales.json.transactions.every((t) => !t.id.startsWith("demo-trx-")), "real user cannot see demo transactions");
  const realReset = await api(s.base, "POST", "/v1/demo/reset", { token: real.token });
  assert.equal(realReset.status, 403);
  const realDashboard = await api(s.base, "GET", "/v1/dashboard", { token: real.token });
  assert.equal(realDashboard.status, 200);
  // Demo user sees only demo data.
  const demoMe = (await api(s.base, "GET", "/v1/auth/me", { token: demo.token })).json;
  assert.equal(demoMe.business.id, DEMO.businessId);
  assert.equal(demoMe.business.is_demo, true);
  const demoProducts = await api(s.base, "GET", "/v1/products", { token: demo.token });
  assert.ok(demoProducts.json.products.every((p) => p.name !== "Produk Nyata"));
  const demoExport = await fetch(`${s.base}/v1/analytics/export.xlsx?period=year&date=2025-06-15&compare=year_ago`, { headers: { Authorization: `Bearer ${demo.token}` } });
  assert.equal(demoExport.status, 200);
  const demoText = [...unzip(Buffer.from(await demoExport.arrayBuffer())).values()].map((b) => b.toString("utf8")).join("\n");
  assert.ok(demoText.includes("Kedai Rasa Nusantara"));
  assert.ok(!demoText.includes("Produk Nyata"));
  const realExport = await fetch(`${s.base}/v1/analytics/export.xlsx?period=custom&from=2026-12-01&to=2026-12-17&compare=previous`, { headers: { Authorization: `Bearer ${real.token}` } });
  const realText = [...unzip(Buffer.from(await realExport.arrayBuffer())).values()].map((b) => b.toString("utf8")).join("\n");
  assert.ok(realText.includes("Warung Nyata"));
  assert.ok(!realText.includes("Kedai Rasa Nusantara"));
  assert.ok(!realText.includes("Nasi Ayam"));

  // Cashier of the demo business cannot reset.
  const cashier = (await api(s.base, "POST", "/v1/auth/login", { body: { phone: "083333333333", pin: "4321" } })).json;
  const cashierReset = await api(s.base, "POST", "/v1/demo/reset", { token: cashier.token });
  assert.equal(cashierReset.status, 403);

  // Seeding without --reset is idempotent.
  const again = seedDemoData(db, { today: TODAY });
  assert.equal(again.created, false);

  const demoBefore = db.prepare("SELECT (SELECT COUNT(*) FROM transactions WHERE business_id = ?) tx, (SELECT SUM(total) FROM transactions WHERE business_id = ? AND status = 'completed') rev, (SELECT COUNT(*) FROM expenses WHERE business_id = ?) exp, (SELECT COUNT(*) FROM products WHERE business_id = ?) prods").get(DEMO.businessId, DEMO.businessId, DEMO.businessId, DEMO.businessId);
  const realBeforeCheck = db.prepare("SELECT (SELECT COUNT(*) FROM transactions WHERE business_id = ?) tx, (SELECT SUM(total) FROM transactions WHERE business_id = ?) rev, (SELECT COUNT(*) FROM products WHERE business_id = ?) prods, (SELECT COUNT(*) FROM users WHERE id = ?) users").get(realBizId, realBizId, realBizId, real.userId);

  // Reset via the API (demo owner).
  const reset = await api(s.base, "POST", "/v1/demo/reset", { token: demo.token });
  assert.equal(reset.status, 200, reset.text);
  assert.equal(reset.json.ok, true);
  assert.equal(reset.json.business_name, "Kedai Rasa Nusantara");
  assert.equal(reset.json.from, "2024-01-01");
  assert.equal(reset.json.to, END);
  assert.equal(reset.json.counts.transactions, demoBefore.tx, "reset reproduces the same record count");
  assert.equal(reset.json.pin, undefined, "reset response does not expose credentials");

  // Demo session stays valid after reset; demo data equals before.
  const still = await api(s.base, "GET", "/v1/auth/me", { token: demo.token });
  assert.equal(still.status, 200);
  assert.equal(still.json.business.is_demo, true);
  const demoAfter = db.prepare("SELECT (SELECT COUNT(*) FROM transactions WHERE business_id = ?) tx, (SELECT SUM(total) FROM transactions WHERE business_id = ? AND status = 'completed') rev, (SELECT COUNT(*) FROM expenses WHERE business_id = ?) exp, (SELECT COUNT(*) FROM products WHERE business_id = ?) prods").get(DEMO.businessId, DEMO.businessId, DEMO.businessId, DEMO.businessId);
  assert.deepEqual(demoAfter, demoBefore, "deterministic reset produces identical totals");

  // Real business data is unchanged.
  const realAfter = db.prepare("SELECT (SELECT COUNT(*) FROM transactions WHERE business_id = ?) tx, (SELECT SUM(total) FROM transactions WHERE business_id = ?) rev, (SELECT COUNT(*) FROM products WHERE business_id = ?) prods, (SELECT COUNT(*) FROM users WHERE id = ?) users").get(realBizId, realBizId, realBizId, real.userId);
  assert.deepEqual(realAfter, realBeforeCheck);
  assert.ok(realAfter.tx >= 1, "real sale still exists");
  assert.equal(db.prepare("SELECT is_demo FROM businesses WHERE id = ?").get(realBizId).is_demo, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM businesses WHERE is_demo = 1").get().n, 1, "only one demo business exists");
  assert.ok(db.prepare("SELECT COUNT(*) n FROM businesses WHERE is_demo = 0").get().n >= 1);

  // Audit log contains the demo.reset action for the demo owner.
  const audit = await api(s.base, "GET", "/v1/audit-logs?action=demo.reset", { token: demo.token });
  assert.ok(audit.json.logs.length >= 1);
});

test("demo entry: Try Demo fails cleanly when no demo environment is seeded", async () => {
  const fresh = await startTestServer();
  try {
    const cfg = await api(fresh.base, "GET", "/v1/auth/config");
    assert.deepEqual(cfg.json, { google_enabled: false, demo_enabled: false });
    const r = await api(fresh.base, "POST", "/v1/auth/demo");
    assert.equal(r.status, 404);
    assert.match(r.json.error.message, /demo belum tersedia/i);
  } finally {
    await fresh.close();
  }
});
