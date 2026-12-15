import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRecipeHpp, convertQty, profitMarginPercent, grossProfit, saleTotals, lineTotal } from "../src/lib/hpp.js";
import { roundRupiah } from "../src/lib/money.js";
import { businessDate, addDays } from "../src/lib/dates.js";
import { hashPin, verifyPin } from "../src/lib/crypto.js";

test("HPP: base cost x (1 + waste) / yield", () => {
  const hpp = computeRecipeHpp({ items: [{ qty: 15, unitCost: 120 }, { qty: 150, unitCost: 20 }, { qty: 1, unitCost: 800 }], wastePct: 10, yieldQty: 1 });
  assert.equal(hpp, 6160);
});

test("HPP: yield divides the batch cost", () => {
  // Batch: 10 portions. 100g coffee at 100/g = 10.000, no waste. HPP per portion = 1.000.
  const hpp = computeRecipeHpp({ items: [{ qty: 100, unitCost: 100 }], wastePct: 0, yieldQty: 10 });
  assert.equal(hpp, 1000);
});

test("HPP: rounds half-up to the nearest rupiah", () => {
  const hpp = computeRecipeHpp({ items: [{ qty: 1, unitCost: 1000 }], wastePct: 0, yieldQty: 3 });
  assert.equal(hpp, 333);
  assert.equal(roundRupiah(333.5), 334);
});

test("HPP: zero yield, empty items, missing price, negative qty fail", () => {
  assert.throws(() => computeRecipeHpp({ items: [{ qty: 1, unitCost: 100 }], yieldQty: 0 }), /yield/i);
  assert.throws(() => computeRecipeHpp({ items: [], yieldQty: 1 }), /minimal satu bahan/i);
  assert.throws(() => computeRecipeHpp({ items: [{ qty: 1, unitCost: undefined }], yieldQty: 1 }), /Harga satuan bahan/);
  assert.throws(() => computeRecipeHpp({ items: [{ qty: 1, unitCost: -5 }], yieldQty: 1 }), /Harga satuan bahan/);
  // A zero-cost ingredient (for example tap water) is allowed.
  assert.equal(computeRecipeHpp({ items: [{ qty: 100, unitCost: 0 }], yieldQty: 1 }), 0);
  assert.throws(() => computeRecipeHpp({ items: [{ qty: -2, unitCost: 100 }], yieldQty: 1 }), /Jumlah bahan/);
});

test("Unit conversion: same family and mismatch", () => {
  assert.equal(convertQty(1, "kg", "g"), 1000);
  assert.equal(convertQty(250, "ml", "l"), 0.25);
  assert.equal(convertQty(2, "pcs", "pcs"), 2);
  assert.throws(() => convertQty(1, "kg", "ml"), /tidak bisa diubah/);
  assert.throws(() => convertQty(1, "galon", "g"), /Satuan tidak dikenal/);
});

test("Profit and margin", () => {
  assert.equal(grossProfit(15000, 6160), 8840);
  assert.equal(Math.round(profitMarginPercent(15000, 6160) * 10) / 10, 58.9);
  assert.equal(profitMarginPercent(0, 100), 0);
});

test("Sale totals and discounts", () => {
  assert.equal(lineTotal(15000, 2), 30000);
  assert.deepEqual(saleTotals({ items: [{ unitPrice: 15000, qty: 2 }, { unitPrice: 5000, qty: 1 }], discountTotal: 5000 }), { subtotal: 35000, discountTotal: 5000, total: 30000 });
  assert.throws(() => saleTotals({ items: [{ unitPrice: 5000, qty: 1 }], discountTotal: 6000 }), /Diskon/);
  assert.throws(() => saleTotals({ items: [] }), /minimal satu produk/);
});

test("Business date respects timezone and day start hour", () => {
  // 2026-12-15T18:30:00Z = 2026-12-16 01:30 WIB. With day start 4, still business day 2026-12-15.
  const at = new Date("2026-12-15T18:30:00Z");
  assert.equal(businessDate(at, "Asia/Jakarta", 0), "2026-12-16");
  assert.equal(businessDate(at, "Asia/Jakarta", 4), "2026-12-15");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("PIN hash and verify", () => {
  const h = hashPin("1234");
  assert.ok(h.startsWith("scrypt$"));
  assert.equal(verifyPin("1234", h), true);
  assert.equal(verifyPin("9999", h), false);
  assert.equal(verifyPin("1234", "garbage"), false);
});
