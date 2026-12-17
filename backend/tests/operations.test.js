import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer, api, createOwner } from "./helpers.js";

let srv;
let base;
let owner;
let cashier;

before(async () => {
  srv = await startTestServer();
  base = srv.base;
  owner = await createOwner(base, { phone: "081333333301", name: "Bu Operasi", business: "Warung Operasi" });
});

after(async () => {
  await srv.close();
});

test("inventory: purchase, opname, and waste move stock and are recorded as movements", async () => {
  const ing = await api(base, "POST", "/v1/ingredients", { token: owner.token, body: { name: "Cup Operasi", unit: "pcs", cost_per_unit: 0, min_stock: 2 } });
  assert.equal(ing.status, 201, ing.text);
  const id = ing.json.product.id;

  const buy = await api(base, "POST", "/v1/inventory/purchases", { token: owner.token, body: { product_id: id, qty: 10, unit: "pcs", total_cost: 50000 } });
  assert.equal(buy.status, 201, buy.text);
  assert.equal(buy.json.qty_on_hand, 10);
  assert.equal(buy.json.unit_cost, 5000);

  // Opname: counted 7, system 10 -> delta -3
  const op = await api(base, "POST", "/v1/inventory/opname", { token: owner.token, body: { product_id: id, counted_qty: 7, reason: "Hitung ulang" } });
  assert.equal(op.status, 200, op.text);
  assert.equal(op.json.delta, -3);
  assert.equal(op.json.qty_on_hand, 7);

  // Opname with the same count is a no-op (no movement, delta 0)
  const same = await api(base, "POST", "/v1/inventory/opname", { token: owner.token, body: { product_id: id, counted_qty: 7 } });
  assert.equal(same.status, 200, same.text);
  assert.equal(same.json.delta, 0);

  // Waste: 2 pcs -> stock 5
  const waste = await api(base, "POST", "/v1/inventory/waste", { token: owner.token, body: { product_id: id, qty: 2, reason: "Tumpah" } });
  assert.equal(waste.status, 200, waste.text);
  assert.equal(waste.json.qty_on_hand, 5);

  const inv = await api(base, "GET", "/v1/inventory", { token: owner.token });
  const row = inv.json.inventory.find((r) => r.id === id);
  assert.equal(row.qty_on_hand, 5);

  const moves = await api(base, "GET", `/v1/inventory/movements?product_id=${id}`, { token: owner.token });
  const types = moves.json.movements.map((m) => m.type).sort();
  assert.deepEqual(types, ["opname", "purchase", "waste"]);
  const wasteMove = moves.json.movements.find((m) => m.type === "waste");
  assert.equal(wasteMove.qty_delta, -2);
  assert.equal(wasteMove.reason, "Tumpah");

  // Waste requires a reason and a positive qty
  assert.equal((await api(base, "POST", "/v1/inventory/waste", { token: owner.token, body: { product_id: id, qty: 1 } })).status, 400);
  assert.equal((await api(base, "POST", "/v1/inventory/waste", { token: owner.token, body: { product_id: id, qty: 0, reason: "x" } })).status, 400);

  // Cashier cannot run opname or waste; can still record a purchase
  const member = await api(base, "POST", "/v1/business/members", { token: owner.token, body: { phone: "082222222201", name: "Kasir Operasi", pin: "4321", role: "cashier" } });
  assert.equal(member.status, 201, member.text);
  const login = await api(base, "POST", "/v1/auth/login", { body: { phone: "082222222201", pin: "4321" } });
  cashier = login.json.token;
  assert.equal((await api(base, "POST", "/v1/inventory/opname", { token: cashier, body: { product_id: id, counted_qty: 1 } })).status, 403);
  assert.equal((await api(base, "POST", "/v1/inventory/waste", { token: cashier, body: { product_id: id, qty: 1, reason: "x" } })).status, 403);
  const cashierBuy = await api(base, "POST", "/v1/inventory/purchases", { token: cashier, body: { product_id: id, qty: 1, unit: "pcs", total_cost: 6000 } });
  assert.equal(cashierBuy.status, 201, cashierBuy.text);
});

test("expenses: list shows recorded expenses; owner voids today's expense once; cashier is blocked", async () => {
  const created = await api(base, "POST", "/v1/expenses", { token: owner.token, body: { amount: 15000, paid_from: "till", note: "Uji void" } });
  assert.equal(created.status, 201, created.text);
  const id = created.json.expense.id;

  const list = await api(base, "GET", "/v1/expenses?limit=5", { token: owner.token });
  assert.equal(list.status, 200, list.text);
  const row = list.json.expenses.find((e) => e.id === id);
  assert.equal(row.status, "recorded");
  assert.equal(row.amount, 15000);

  // Cashier cannot void an expense
  assert.equal((await api(base, "POST", `/v1/expenses/${id}/void`, { token: cashier, body: { reason: "Bukan hak kasir" } })).status, 403);

  // Reason is required and must be at least 3 characters
  assert.equal((await api(base, "POST", `/v1/expenses/${id}/void`, { token: owner.token, body: { reason: "x" } })).status, 400);

  const voided = await api(base, "POST", `/v1/expenses/${id}/void`, { token: owner.token, body: { reason: "Salah catat" } });
  assert.equal(voided.status, 200, voided.text);
  assert.equal(voided.json.expense.status, "voided");

  // A second void is a conflict, and the voided expense no longer counts in the report
  assert.equal((await api(base, "POST", `/v1/expenses/${id}/void`, { token: owner.token, body: { reason: "Lagi" } })).status, 409);
  const me = await api(base, "GET", "/v1/auth/me", { token: owner.token });
  const report = await api(base, "GET", `/v1/reports/summary?from=${me.json.today}&to=${me.json.today}`, { token: owner.token });
  assert.equal(report.json.expenses_by_category.some((c) => c.total === 15000), false);
});

test("staff: an existing registered user keeps their PIN and account when added as a cashier", async () => {
  const reg = await api(base, "POST", "/v1/auth/register", { body: { phone: "082222222299", name: "Staf Lama", pin: "7788" } });
  assert.equal(reg.status, 201, reg.text);
  const before = await api(base, "POST", "/v1/auth/login", { body: { phone: "082222222299", pin: "7788" } });
  assert.equal(before.status, 200, before.text);
  assert.equal(before.json.business_id, null);

  // Wrong PIN: the phone already has another account, so the owner must not take it over
  const wrongPin = await api(base, "POST", "/v1/business/members", { token: owner.token, body: { phone: "082222222299", name: "Staf Lama", pin: "0000", role: "cashier" } });
  assert.equal(wrongPin.status, 409);

  // Correct PIN links the existing user to the business
  const added = await api(base, "POST", "/v1/business/members", { token: owner.token, body: { phone: "082222222299", name: "Staf Lama", pin: "7788", role: "cashier" } });
  assert.equal(added.status, 201, added.text);
  assert.equal(added.json.member.name, "Staf Lama");

  // Duplicate membership is rejected
  assert.equal((await api(base, "POST", "/v1/business/members", { token: owner.token, body: { phone: "082222222299", name: "Staf Lama", pin: "7788", role: "cashier" } })).status, 409);

  // The existing session now sees the business as a cashier; login from scratch does too
  const meExistingSession = await api(base, "GET", "/v1/auth/me", { token: before.json.token });
  assert.equal(meExistingSession.json.role, "cashier");
  assert.equal(meExistingSession.json.business.name, "Warung Operasi");
  const fresh = await api(base, "POST", "/v1/auth/login", { body: { phone: "082222222299", pin: "7788" } });
  assert.equal(fresh.status, 200, fresh.text);
  assert.equal(fresh.json.role, "cashier");
  const members = await api(base, "GET", "/v1/business/members", { token: owner.token });
  assert.equal(members.json.members.filter((m) => m.phone === "082222222299").length, 1);
});
