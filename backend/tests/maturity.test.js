import test from "node:test";
import assert from "node:assert/strict";
import { startTestServer, api, createOwner } from "./helpers.js";

async function addCashier(base, owner, phone = "083333333333", pin = "4321") {
  await api(base, "POST", "/v1/auth/register", { body: { phone, name: "Kasir", pin } });
  const add = await api(base, "POST", "/v1/business/members", { token: owner.token, body: { name: "Kasir", phone, pin, role: "cashier" } });
  assert.equal(add.status, 201, add.text);
  const login = await api(base, "POST", "/v1/auth/login", { body: { phone, pin } });
  assert.equal(login.status, 200);
  return { token: login.json.token, userId: login.json.user.id };
}

test("Audit log: important operations are recorded with actor, before/after values, and are read-only for owners", async () => {
  const s = await startTestServer();
  try {
    const owner = await createOwner(s.base, { phone: "081111111111", name: "Owner Audit", business: "Warung Audit" });
    const token = owner.token;
    const ing = (await api(s.base, "POST", "/v1/ingredients", { token, body: { name: "Beras", unit: "g", cost_per_unit: 12, min_stock: 100 } })).json.product;
    const p = (await api(s.base, "POST", "/v1/products", { token, body: { name: "Nasi Uduk", price: 15000, unit: "porsi", fixed_hpp: 5000 } })).json.product;
    await api(s.base, "PATCH", `/v1/products/${p.id}`, { token, body: { price: 16000, name: "Nasi Uduk Spesial" } });
    // Ingredient cost change via purchase.
    await api(s.base, "POST", "/v1/inventory/purchases", { token, body: { product_id: ing.id, qty: 1000, total_cost: 15000, business_date: "2026-12-01" } });
    const me = (await api(s.base, "GET", "/v1/auth/me", { token })).json;
    // Expense create + void (today, because voids are same-day only).
    const exp = (await api(s.base, "POST", "/v1/expenses", { token, body: { amount: 25000, business_date: me.today, note: "Gas" } })).json.expense;
    const expVoid = await api(s.base, "POST", `/v1/expenses/${exp.id}/void`, { token, body: { reason: "Salah catat" } });
    assert.equal(expVoid.status, 200, expVoid.text);
    // Sale create + void (today).
    const sale = (await api(s.base, "POST", "/v1/sales", { token, body: { business_date: me.today, payment_method: "cash", amount_paid: 20000, items: [{ product_id: p.id, qty: 1 }] } })).json.transaction;
    // Opname + waste.
    await api(s.base, "POST", "/v1/inventory/opname", { token, body: { product_id: ing.id, counted_qty: 990, business_date: "2026-12-01", reason: "Hitung fisik" } });
    await api(s.base, "POST", "/v1/inventory/waste", { token, body: { product_id: ing.id, qty: 5, reason: "Tumpah", business_date: "2026-12-01" } });
    await api(s.base, "POST", `/v1/sales/${sale.id}/void`, { token, body: { reason: "Dobel" } });
    const cashier = await addCashier(s.base, owner);
    // Account security / business settings / profile.
    await api(s.base, "PATCH", "/v1/profile", { token, body: { avatar: "blue" } });
    await api(s.base, "PATCH", "/v1/settings", { token, body: { language: "en" } });
    await api(s.base, "PATCH", "/v1/business", { token, body: { name: "Warung Audit Baru" } });
    await api(s.base, "POST", "/v1/auth/change-pin", { token, body: { old_pin: "1234", new_pin: "1235" } });

    const res = await api(s.base, "GET", "/v1/audit-logs?limit=200", { token });
    assert.equal(res.status, 200);
    const logs = res.json.logs;
    const actions = new Set(logs.map((l) => l.action));
    for (const expected of [
      "product.create", "product.update", "ingredient.create", "stock.purchase", "expense.create", "expense.void",
      "sale.create", "sale.void", "stock.opname", "stock.waste", "member.add", "settings.update", "business.update", "auth.change_pin", "profile.update",
    ]) {
      assert.ok(actions.has(expected), `audit action ${expected} exists`);
    }
    // Newest first ordering.
    for (let i = 1; i < logs.length; i += 1) assert.ok(logs[i - 1].created_at >= logs[i].created_at, "logs are newest first");

    // Product update has before and after values.
    const upd = logs.find((l) => l.action === "product.update");
    assert.equal(upd.entity_type, "product");
    assert.equal(upd.entity_id, p.id);
    assert.equal(upd.actor.id, owner.userId);
    assert.equal(upd.actor.name, "Owner Audit");
    assert.equal(upd.detail.before.name, "Nasi Uduk");
    assert.equal(upd.detail.after.name, "Nasi Uduk Spesial");
    assert.equal(upd.detail.before.price, 15000);
    assert.equal(upd.detail.after.price, 16000);

    // Ingredient cost change records before/after.
    const purchase = logs.find((l) => l.action === "stock.purchase");
    assert.deepEqual(purchase.detail.price_change, { before: 12, after: 15 });

    // Voids and permissions actions are present with detail.
    assert.equal(logs.find((l) => l.action === "sale.void").detail.reason, "Dobel");
    assert.equal(logs.find((l) => l.action === "expense.void").detail.reason, "Salah catat");
    assert.equal(logs.find((l) => l.action === "member.add").detail.role, "cashier");
    assert.equal(logs.find((l) => l.action === "business.update").detail.before.name, "Warung Audit");

    // Filter and pagination.
    const filtered = await api(s.base, "GET", "/v1/audit-logs?action=stock.opname", { token });
    assert.ok(filtered.json.logs.length >= 1);
    assert.ok(filtered.json.logs.every((l) => l.action === "stock.opname"));
    assert.ok(filtered.json.actions.includes("sale.void"));
    const page1 = await api(s.base, "GET", "/v1/audit-logs?limit=3", { token });
    assert.equal(page1.json.logs.length, 3);
    assert.equal(page1.json.has_more, true);
    const page2 = await api(s.base, "GET", `/v1/audit-logs?limit=3&before=${encodeURIComponent(page1.json.next_before)}`, { token });
    assert.equal(page2.status, 200);
    assert.ok(page2.json.logs.every((l) => l.created_at < page1.json.next_before || (l.created_at <= page1.json.next_before && l.id !== page1.json.logs[0].id)));

    // Cashier cannot read the audit log; another owner cannot see it; anonymous is rejected.
    assert.equal((await api(s.base, "GET", "/v1/audit-logs", { token: cashier.token })).status, 403);
    assert.equal((await api(s.base, "GET", "/v1/audit-logs")).status, 401);
    const other = await createOwner(s.base, { phone: "082222222222", name: "Owner Lain", business: "Usaha Lain" });
    const otherLogs = await api(s.base, "GET", "/v1/audit-logs", { token: other.token });
    assert.equal(otherLogs.status, 200);
    assert.ok(otherLogs.json.logs.every((l) => l.action !== "sale.void" && l.entity_id !== p.id));

    // Audit history cannot be changed or deleted through the API.
    for (const method of ["DELETE", "PATCH", "PUT"]) {
      const r = await api(s.base, method, `/v1/audit-logs/${logs[0].id}`, { token, body: { action: "x" } });
      assert.equal(r.status, 404, `${method} on audit log is not routed`);
    }
    const del = await api(s.base, "DELETE", "/v1/audit-logs", { token });
    assert.equal(del.status, 404);
  } finally {
    await s.close();
  }
});

test("RBAC: sensitive operations are enforced on the backend for cashiers", async () => {
  const s = await startTestServer();
  try {
    const owner = await createOwner(s.base, { phone: "081111111111", name: "Owner RBAC", business: "Warung RBAC" });
    const cashier = await addCashier(s.base, owner);
    const ing = (await api(s.base, "POST", "/v1/ingredients", { token: owner.token, body: { name: "Gula", unit: "g", cost_per_unit: 15, min_stock: 10 } })).json.product;
    const p = (await api(s.base, "POST", "/v1/products", { token: owner.token, body: { name: "Teh", price: 5000, unit: "gelas", fixed_hpp: 1500 } })).json.product;
    const today = (await api(s.base, "GET", "/v1/auth/me", { token: owner.token })).json.today;

    // Forbidden for cashier: reports, analytics, export, insights, copilot, simulator, dead stock, audit, members, business settings, products/categories, opname, waste, voids, demo reset.
    const forbidden = [
      ["GET", "/v1/reports/summary"],
      ["GET", "/v1/reports/export.csv?type=sales"],
      ["GET", "/v1/analytics/report?period=month"],
      ["GET", "/v1/analytics/summary"],
      ["GET", "/v1/analytics/export.xlsx?period=month"],
      ["GET", "/v1/insights"],
      ["GET", "/v1/insights/dead-stock"],
      ["POST", "/v1/copilot", { question: "profit hari ini?" }],
      ["POST", "/v1/simulator", {}],
      ["GET", "/v1/audit-logs"],
      ["GET", "/v1/business/members"],
      ["POST", "/v1/business/members", { name: "X", phone: "081234567890", pin: "1234" }],
      ["PATCH", "/v1/business", { name: "Hacked" }],
      ["POST", "/v1/products", { name: "Palsu", price: 1000 }],
      ["POST", "/v1/categories", { name: "Palsu", kind: "product" }],
      ["PATCH", `/v1/products/${p.id}`, { price: 1 }],
      ["POST", `/v1/products/${p.id}/archive`],
      ["POST", "/v1/inventory/opname", { product_id: ing.id, counted_qty: 5, business_date: today }],
      ["POST", "/v1/inventory/waste", { product_id: ing.id, qty: 1, reason: "x", business_date: today }],
      ["POST", "/v1/demo/reset"],
    ];
    for (const [method, path, body] of forbidden) {
      const r = await api(s.base, method, path, { token: cashier.token, body });
      assert.equal(r.status, 403, `cashier ${method} ${path} must be 403 (got ${r.status})`);
    }

    // Allowed for cashier: sales, expenses, purchases, catalog reads, own profile/settings, closing, dashboard, inventory list.
    const allowed = [
      ["GET", "/v1/products"],
      ["GET", "/v1/products?kind=ingredient"],
      ["GET", "/v1/categories"],
      ["GET", "/v1/inventory"],
      ["GET", "/v1/dashboard"],
      ["POST", "/v1/sales", { business_date: today, payment_method: "cash", amount_paid: 5000, items: [{ product_id: p.id, qty: 1 }] }],
      ["POST", "/v1/expenses", { amount: 2000, business_date: today, note: "Parkir" }],
      ["POST", "/v1/inventory/purchases", { product_id: ing.id, qty: 100, total_cost: 1500, business_date: today }],
      ["GET", "/v1/closings/preview"],
      ["GET", "/v1/onboarding"],
      ["PATCH", "/v1/profile", { name: "Kasir Baru" }],
      ["PATCH", "/v1/settings", { theme: "dark" }],
    ];
    for (const [method, path, body] of allowed) {
      const r = await api(s.base, method, path, { token: cashier.token, body });
      assert.ok(r.status >= 200 && r.status < 300, `cashier ${method} ${path} must succeed (got ${r.status}: ${r.text})`);
    }
    // Cashier cannot void a sale.
    const sales = await api(s.base, "GET", "/v1/sales?date=" + today, { token: cashier.token });
    const saleId = sales.json.transactions[0].id;
    const voidRes = await api(s.base, "POST", `/v1/sales/${saleId}/void`, { token: cashier.token, body: { reason: "Coba" } });
    assert.equal(voidRes.status, 403);
    // Cashier cannot revoke the owner's sessions or change the owner PIN (only own session/PIN).
    const pin = await api(s.base, "POST", "/v1/auth/change-pin", { token: cashier.token, body: { old_pin: "4321", new_pin: "4322" } });
    assert.equal(pin.status, 200);
  } finally {
    await s.close();
  }
});

test("Onboarding checklist progresses with real records and tracks the first report view", async () => {
  const s = await startTestServer();
  try {
    const owner = await createOwner(s.base, { phone: "081111111111", name: "Owner Onboard", business: "Warung Onboard" });
    const token = owner.token;
    const step = async () => {
      const r = await api(s.base, "GET", "/v1/onboarding", { token });
      assert.equal(r.status, 200);
      return Object.fromEntries(r.json.steps.map((x) => [x.key, x]));
    };
    let st = await step();
    assert.equal(st.business.done, true);
    assert.equal(st.product.done, false);
    assert.equal(st.sale.done, false);
    assert.equal(st.report.done, false);

    const ing = (await api(s.base, "POST", "/v1/ingredients", { token, body: { name: "Kopi", unit: "g", cost_per_unit: 100 } })).json.product;
    st = await step();
    assert.equal(st.ingredient.done, true);
    const p = (await api(s.base, "POST", "/v1/products", { token, body: { name: "Kopi Hitam", price: 8000, unit: "gelas" } })).json.product;
    st = await step();
    assert.equal(st.product.done, true);
    await api(s.base, "PUT", `/v1/products/${p.id}/recipe`, { token, body: { yield_qty: 1, waste_pct: 0, items: [{ ingredient_id: ing.id, qty: 15 }] } });
    await api(s.base, "POST", "/v1/inventory/purchases", { token, body: { product_id: ing.id, qty: 500, total_cost: 50000, business_date: "2026-12-16" } });
    st = await step();
    assert.equal(st.recipe.done, true);
    assert.equal(st.stock.done, true);
    const today = (await api(s.base, "GET", "/v1/auth/me", { token })).json.today;
    await api(s.base, "POST", "/v1/sales", { token, body: { business_date: today, payment_method: "cash", amount_paid: 8000, items: [{ product_id: p.id, qty: 1 }] } });
    st = await step();
    assert.equal(st.sale.done, true);
    assert.equal(st.report.done, false, "report step needs the first report view event");

    const bad = await api(s.base, "POST", "/v1/onboarding/event", { token, body: { event: "unknown_event" } });
    assert.equal(bad.status, 400);
    const ev = await api(s.base, "POST", "/v1/onboarding/event", { token, body: { event: "report_viewed" } });
    assert.equal(ev.status, 200);
    const final = await api(s.base, "GET", "/v1/onboarding", { token });
    assert.equal(final.json.all_done, true);
    assert.equal(final.json.completed_count, final.json.total);
  } finally {
    await s.close();
  }
});
