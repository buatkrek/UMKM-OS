// Demo environment: a dedicated, isolated business ("Kedai Rasa Nusantara") with three years
// of interconnected data (2024-01-01 to 2026-12-17 or today if earlier).
//
// Safety rules:
//  - Only rows belonging to businesses with is_demo = 1 are ever deleted by resetDemoData().
//  - Real businesses, real users, and their data are never modified.
//  - Deterministic: a fixed-seed PRNG and fixed IDs produce the same dataset on every reset.
//  - Business timezone: Asia/Jakarta. No transactions after the end date.
//  - All numbers are computed from the records that are inserted: sales affect stock,
//    purchases increase stock, waste/opname adjust stock, recipe cost gives HPP snapshot,
//    closing cash is derived from cash sales and cash expenses.
import { tx } from "../db.js";
import { hashPin } from "../lib/crypto.js";
import { addDays } from "../lib/dates.js";
import { computeRecipeHpp, lineTotal, saleTotals } from "../lib/hpp.js";

export const DEMO = {
  userId: "demo-user-owner",
  businessId: "demo-biz",
  outletId: "demo-outlet",
  phone: "080000000001",
  pin: "1234",
  ownerName: "Rina Pemilik",
  businessName: "Kedai Rasa Nusantara",
  address: "Jl. Kaliurang No. 45, Yogyakarta",
  businessPhone: "081234500001",
  timezone: "Asia/Jakarta",
  start: "2024-01-01",
  datasetEnd: "2026-12-17",
};

export function demoEndDate(today) {
  return today && today < DEMO.datasetEnd ? today : DEMO.datasetEnd;
}

// Deterministic PRNG (mulberry32).
function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Asia/Jakarta is UTC+7 all year (no daylight saving).
function jakartaIso(date, time = "12:00:00") {
  return new Date(`${date}T${time}+07:00`).toISOString();
}

function compactDate(date) {
  return date.replaceAll("-", "");
}

function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

// ---------- Catalog definitions ----------
const PRODUCT_CATEGORIES = ["Makanan", "Minuman", "Camilan"];
const EXPENSE_CATEGORIES = ["Bahan Baku", "Gaji", "Listrik & Air", "Sewa", "Kemasan", "Lainnya"];

// base: [cost2024, cost2025, cost2026] in rupiah per base unit.
export const INGREDIENTS = [
  { key: "beras", name: "Beras", unit: "g", base: [14, 15, 16], min: 3000, pack: 1000, expires: null },
  { key: "ayam", name: "Ayam fillet", unit: "g", base: [36, 42, 46], min: 1500, pack: 500, expires: 3 },
  { key: "telur", name: "Telur ayam", unit: "butir", base: [2200, 2500, 2700], min: 30, pack: 30, expires: 21 },
  { key: "mie", name: "Mie kuning", unit: "g", base: [12, 13, 13], min: 2000, pack: 1000, expires: 14 },
  { key: "minyak", name: "Minyak goreng", unit: "ml", base: [16, 19, 20], min: 2000, pack: 1000, expires: null },
  { key: "kol", name: "Kol / sayur", unit: "g", base: [9, 10, 11], min: 1000, pack: 500, expires: 6 },
  { key: "bumbu", name: "Bumbu racik", unit: "g", base: [22, 24, 26], min: 500, pack: 500, expires: 30 },
  { key: "kopi", name: "Kopi bubuk", unit: "g", base: [130, 150, 175], min: 500, pack: 500, expires: null },
  { key: "susu", name: "Susu UHT", unit: "ml", base: [20, 22, 24], min: 1500, pack: 1000, expires: 14 },
  { key: "gula", name: "Gula pasir", unit: "g", base: [15, 17, 18], min: 1000, pack: 1000, expires: null },
  { key: "teh", name: "Teh celup", unit: "pcs", base: [400, 450, 500], min: 100, pack: 100, expires: 180 },
  { key: "es", name: "Es batu", unit: "g", base: [1, 1, 1], min: 10000, pack: 10000, expires: null },
  { key: "jeruk", name: "Jeruk peras", unit: "g", base: [16, 18, 20], min: 1000, pack: 500, expires: 10 },
  { key: "pisang", name: "Pisang kepok", unit: "g", base: [18, 20, 22], min: 1000, pack: 500, expires: 4 },
  { key: "tepung", name: "Tepung terigu", unit: "g", base: [11, 12, 13], min: 1000, pack: 1000, expires: null },
  { key: "cup", name: "Cup plastik", unit: "pcs", base: [800, 900, 1000], min: 100, pack: 100, expires: null },
];

export const PRODUCTS = [
  {
    key: "nasiAyam", name: "Nasi Ayam", category: "Makanan", price: 25000, unit: "porsi", waste: 5,
    recipe: [["beras", 150], ["ayam", 120], ["kol", 30], ["bumbu", 10], ["minyak", 15]],
  },
  {
    key: "nasiGoreng", name: "Nasi Goreng", category: "Makanan", price: 22000, unit: "porsi", waste: 4,
    recipe: [["beras", 150], ["telur", 1], ["ayam", 25], ["kol", 30], ["bumbu", 10], ["minyak", 15]],
  },
  {
    key: "mieGoreng", name: "Mie Goreng", category: "Makanan", price: 20000, unit: "porsi", waste: 4,
    recipe: [["mie", 150], ["kol", 30], ["bumbu", 10], ["minyak", 15]],
  },
  {
    key: "kopiSusu", name: "Kopi Susu", category: "Minuman", price: 18000, unit: "gelas", waste: 3,
    recipe: [["kopi", 15], ["susu", 120], ["gula", 15], ["es", 80], ["cup", 1]],
  },
  {
    key: "esTeh", name: "Es Teh", category: "Minuman", price: 7000, unit: "gelas", waste: 2,
    recipe: [["teh", 1], ["gula", 20], ["es", 80], ["cup", 1]],
  },
  {
    key: "jusJeruk", name: "Jus Jeruk", category: "Minuman", price: 15000, unit: "gelas", waste: 3,
    recipe: [["jeruk", 200], ["gula", 10], ["es", 60], ["cup", 1]],
  },
  {
    key: "pisangGoreng", name: "Pisang Goreng", category: "Camilan", price: 12000, unit: "porsi", waste: 4,
    recipe: [["pisang", 120], ["tepung", 40], ["minyak", 20], ["gula", 5]],
  },
  {
    key: "airMineral", name: "Air Mineral", category: "Minuman", price: 5000, unit: "botol", waste: 0,
    trackStock: true, fixedHpp: 2500, recipe: [],
  },
];

const HPP_FIXED = { airMineral: 2500 };
const PAYMENT_METHODS = [
  ["cash", 0.44],
  ["qris", 0.42],
  ["transfer", 0.09],
  ["other", 0.01],
  ["unpaid", 0.04],
];

// Ingredient cost per base unit on a business date (realistic inflation and shocks).
export function ingredientCostAt(key, date) {
  const ing = INGREDIENTS.find((i) => i.key === key);
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const yi = year <= 2024 ? 0 : year === 2025 ? 1 : 2;
  let cost = ing.base[yi];
  if (key === "ayam" && year === 2025 && month >= 7) cost = 44;
  if (key === "telur" && year === 2025 && month >= 7 && month <= 10) cost = 3100;
  if (key === "jeruk" && (month === 11 || month === 12 || month <= 2)) cost = Math.round(cost * 1.25);
  if (key === "beras" && year === 2026 && month >= 10) cost = 18;
  if (key === "minyak" && year === 2025 && month <= 3) cost = 18;
  return cost;
}

function isRamadanLebaran(date) {
  const md = date.slice(5);
  if (date.startsWith("2024")) {
    if (md >= "03-12" && md <= "04-09") return "ramadan";
    if (md >= "04-10" && md <= "04-12") return "lebaran";
  }
  if (date.startsWith("2025")) {
    if (md >= "02-28" && md <= "03-29") return "ramadan";
    if (md >= "03-30" && md <= "04-02") return "lebaran";
  }
  if (date.startsWith("2026")) {
    if (md >= "02-17" && md <= "03-19") return "ramadan";
    if (md >= "03-20" && md <= "03-22") return "lebaran";
  }
  return null;
}

function weightedPick(rng, weights, exclude) {
  const entries = Object.entries(weights).filter(([k]) => !exclude.has(k) && weights[k] > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[entries.length - 1][0];
}

function pickPayment(rng) {
  const r = rng();
  let acc = 0;
  for (const [method, p] of PAYMENT_METHODS) {
    acc += p;
    if (r < acc) return method;
  }
  return "cash";
}

function productWeights(progress, date) {
  const month = Number(date.slice(5, 7));
  const hot = month >= 4 && month <= 10;
  const mie = progress < 0.38 ? 0.17 : Math.max(0.055, 0.17 - ((progress - 0.38) / 0.62) * 0.115);
  return {
    nasiAyam: 0.25 + 0.05 * progress,
    nasiGoreng: 0.19 - 0.015 * progress,
    mieGoreng: mie,
    kopiSusu: 0.14 + 0.075 * progress,
    esTeh: 0.14 - 0.02 * progress,
    jusJeruk: hot ? 0.115 : 0.07,
    pisangGoreng: 0.09 + 0.045 * progress,
    airMineral: 0.05,
  };
}

function dayFactor(date, progress) {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 Sun .. 6 Sat
  let f = 1;
  if (dow === 6) f *= 1.35;
  else if (dow === 0) f *= 1.3;
  else if (dow === 5) f *= 1.15;
  else if (dow === 1) f *= 0.88;
  const md = date.slice(5);
  if (md >= "01-01" && md <= "01-07") f *= 0.85;
  if (md >= "12-20" && md <= "12-31") f *= 1.2;
  const season = isRamadanLebaran(date);
  if (season === "ramadan") f *= 1.18;
  if (season === "lebaran") f *= 0.4;
  // Payday weekend boost at the end/start of the month.
  const day = Number(date.slice(8, 10));
  if (day >= 25 || day <= 3) f *= 1.08;
  return f;
}

// ---------- Deletion (demo business only) ----------
function demoBusinessIds(db) {
  return db.prepare("SELECT id FROM businesses WHERE is_demo = 1").all().map((r) => r.id);
}

export function demoExists(db) {
  return demoBusinessIds(db).length > 0 && Boolean(db.prepare("SELECT 1 FROM business_members m JOIN businesses b ON b.id = m.business_id WHERE b.is_demo = 1 AND m.role = 'owner' LIMIT 1").get());
}

function deleteDemoBusinessData(db) {
  for (const businessId of demoBusinessIds(db)) {
    db.prepare("DELETE FROM onboarding_events WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM transaction_items WHERE transaction_id IN (SELECT id FROM transactions WHERE business_id = ?)").run(businessId);
    db.prepare("DELETE FROM transactions WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM expenses WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM inventory_movements WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM daily_closings WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM recipe_items WHERE recipe_id IN (SELECT id FROM recipes WHERE business_id = ?)").run(businessId);
    db.prepare("DELETE FROM recipes WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM products WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM categories WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM audit_logs WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM business_members WHERE business_id = ?").run(businessId);
    db.prepare("DELETE FROM outlets WHERE business_id = ?").run(businessId);
  }
  // The business row, the fixed demo user row, and sessions are kept (sessions reference
  // both). The business row is updated in place below; this keeps active demo sessions valid.
}

// ---------- Seed ----------
export function seedDemoData(db, { reset = false, today = null, actorUserId = null } = {}) {
  const existing = demoBusinessIds(db);
  if (existing.length > 0 && !reset) {
    return { created: false, reset: false, business_id: existing[0], phone: DEMO.phone, pin: DEMO.pin, business_name: DEMO.businessName };
  }
  if (existing.length > 0 && reset) {
    // Guard: the demo phone must not belong to a real (non-demo) account.
    const clash = db.prepare("SELECT id FROM users WHERE phone = ? AND id != ?").get(DEMO.phone, DEMO.userId);
    if (clash) throw new Error("Nomor HP demo dipakai akun nyata. Reset dibatalkan.");
    if (!existing.includes(DEMO.businessId)) throw new Error("ID usaha demo tidak dikenal. Reset dibatalkan.");
  }

  const end = demoEndDate(today);
  const rng = makeRng(20241217);
  const counts = {
    products: 0, ingredients: 0, recipes: 0, categories: 0, transactions: 0, transaction_items: 0,
    voided_transactions: 0, purchases: 0, inventory_movements: 0, expenses: 0, daily_closings: 0, waste: 0, opname: 0, audit_logs: 0,
  };

  tx(db, () => {
    if (existing.length > 0) deleteDemoBusinessData(db);
    const startNow = new Date().toISOString();

    // ---- demo user (fixed id) ----
    const user = db.prepare("SELECT id FROM users WHERE id = ?").get(DEMO.userId);
    if (!user) {
      db.prepare("INSERT INTO users (id, phone, name, pin_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(DEMO.userId, DEMO.phone, DEMO.ownerName, hashPin(DEMO.pin), jakartaIso(DEMO.start, "08:00:00"));
    } else {
      db.prepare("UPDATE users SET phone = ?, name = ?, pin_hash = ? WHERE id = ?").run(DEMO.phone, DEMO.ownerName, hashPin(DEMO.pin), DEMO.userId);
    }

    // ---- business, outlet, membership ----
    if (existing.length === 0) {
      db.prepare(
        "INSERT INTO businesses (id, name, sector, timezone, address, phone, day_start_hour, cash_tolerance, currency, is_demo, created_at, updated_at) VALUES (?, ?, 'kuliner', ?, ?, ?, 0, 10000, 'IDR', 1, ?, ?)"
      ).run(DEMO.businessId, DEMO.businessName, DEMO.timezone, DEMO.address, DEMO.businessPhone, jakartaIso(DEMO.start, "08:00:00"), jakartaIso(DEMO.start, "08:00:00"));
    } else {
      db.prepare(
        "UPDATE businesses SET name = ?, sector = 'kuliner', timezone = ?, address = ?, phone = ?, day_start_hour = 0, cash_tolerance = 10000, currency = 'IDR', is_demo = 1, created_at = ?, updated_at = ? WHERE id = ?"
      ).run(DEMO.businessName, DEMO.timezone, DEMO.address, DEMO.businessPhone, jakartaIso(DEMO.start, "08:00:00"), jakartaIso(DEMO.start, "08:00:00"), DEMO.businessId);
    }
    db.prepare("INSERT INTO outlets (id, business_id, name, created_at) VALUES (?, ?, 'Outlet Utama', ?)").run(DEMO.outletId, DEMO.businessId, jakartaIso(DEMO.start, "08:00:00"));
    db.prepare("INSERT INTO business_members (id, business_id, user_id, role, created_at) VALUES (?, ?, ?, 'owner', ?)").run("demo-member-owner", DEMO.businessId, DEMO.userId, jakartaIso(DEMO.start, "08:00:00"));

    const dayUsage = new Map();
    let auditSeq = 0;
    const logAudit = (date, time, action, entityType, entityId, detail) => {
      auditSeq += 1;
      db.prepare(
        "INSERT INTO audit_logs (id, business_id, actor_user_id, action, entity_type, entity_id, detail, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(
        `demo-audit-${String(auditSeq).padStart(5, "0")}`, DEMO.businessId, DEMO.userId, action, entityType, entityId,
        detail === null || detail === undefined ? null : JSON.stringify(detail), "demo-seed", jakartaIso(date, time)
      );
      counts.audit_logs += 1;
    };

    // ---- categories ----
    const productCatIds = {};
    const expenseCatIds = {};
    PRODUCT_CATEGORIES.forEach((name, i) => {
      const id = `demo-cat-p-${i + 1}`;
      productCatIds[name] = id;
      db.prepare("INSERT INTO categories (id, business_id, name, kind, created_at) VALUES (?, ?, ?, 'product', ?)").run(id, DEMO.businessId, name, jakartaIso(DEMO.start, "08:00:00"));
      counts.categories += 1;
    });
    EXPENSE_CATEGORIES.forEach((name, i) => {
      const id = `demo-cat-e-${i + 1}`;
      expenseCatIds[name] = id;
      db.prepare("INSERT INTO categories (id, business_id, name, kind, created_at) VALUES (?, ?, ?, 'expense', ?)").run(id, DEMO.businessId, name, jakartaIso(DEMO.start, "08:00:00"));
      counts.categories += 1;
    });

    // ---- ingredients + products ----
    const ingIds = {};
    const prodIds = {};
    const prodByKey = {};
    const ingByKey = {};
    for (const ing of INGREDIENTS) {
      const id = `demo-ing-${ing.key}`;
      ingIds[ing.key] = id;
      ingByKey[ing.key] = ing;
      db.prepare(
        "INSERT INTO products (id, business_id, kind, name, unit, price, hpp_mode, fixed_hpp, cost_per_unit, track_stock, min_stock, active, created_at, updated_at) VALUES (?, ?, 'ingredient', ?, ?, 0, 'fixed', 0, ?, 1, ?, 1, ?, ?)"
      ).run(id, DEMO.businessId, ing.name, ing.unit, ing.base[0], ing.min, startNow, startNow);
      counts.ingredients += 1;
    }
    for (const p of PRODUCTS) {
      const id = `demo-prod-${p.key}`;
      prodIds[p.key] = id;
      prodByKey[p.key] = p;
      db.prepare(
        "INSERT INTO products (id, business_id, kind, category_id, name, unit, price, hpp_mode, fixed_hpp, cost_per_unit, track_stock, min_stock, active, created_at, updated_at) VALUES (?, ?, 'product', ?, ?, ?, ?, ?, ?, 0, ?, ?, 1, ?, ?)"
      ).run(
        id, DEMO.businessId, productCatIds[p.category], p.name, p.unit, p.price,
        p.trackStock ? "fixed" : "recipe", p.fixedHpp || 0, p.trackStock ? 1 : 0, p.trackStock ? 12 : 0, startNow, startNow
      );
      counts.products += 1;
    }

    // ---- recipes ----
    for (const p of PRODUCTS) {
      if (!p.recipe.length) continue;
      const rid = `demo-recipe-${p.key}`;
      const hpp = computeRecipeHpp({ items: p.recipe.map(([k, q]) => ({ qty: q, unitCost: ingredientCostAt(k, DEMO.start) })), wastePct: p.waste, yieldQty: 1 });
      db.prepare("INSERT INTO recipes (id, business_id, product_id, yield_qty, waste_pct, computed_hpp, computed_at) VALUES (?, ?, ?, 1, ?, ?, ?)").run(rid, DEMO.businessId, prodIds[p.key], p.waste, hpp, startNow);
      for (const [k, q] of p.recipe) {
        db.prepare("INSERT INTO recipe_items (id, recipe_id, ingredient_id, qty) VALUES (?, ?, ?, ?)").run(`demo-ri-${p.key}-${k}`, rid, ingIds[k], q);
      }
      counts.recipes += 1;
    }

    // Initial setup audit entries (dated on the first business day).
    logAudit(DEMO.start, "08:00:00", "business.create", "business", DEMO.businessId, { name: DEMO.businessName });
    for (const ing of INGREDIENTS) logAudit(DEMO.start, "08:05:00", "ingredient.create", "product", ingIds[ing.key], { name: ing.name, unit: ing.unit });
    for (const p of PRODUCTS) logAudit(DEMO.start, "08:10:00", "product.create", "product", prodIds[p.key], { name: p.name, price: p.price });
    for (const p of PRODUCTS.filter((x) => x.recipe.length)) logAudit(DEMO.start, "08:15:00", "recipe.update", "product", prodIds[p.key], { hpp_note: "initial recipe" });

    // ---- in-memory simulation state ----
    const stock = new Map();
    for (const ing of INGREDIENTS) stock.set(ing.key, 0);
    stock.set("airMineral", 0);
    const currentCost = new Map();
    for (const ing of INGREDIENTS) currentCost.set(ing.key, ingredientCostAt(ing.key, DEMO.start));

    let seqGlobal = 0;
    let purchaseSeq = 0;
    let expenseSeq = 0;
    let closingSeq = 0;
    let wasteSeq = 0;
    let opnameSeq = 0;
    let openingCash = 0;

    const insertPurchase = (date, time, key, qty, unitCost, expiresAt) => {
      const isIng = ingByKey[key];
      const productId = isIng ? ingIds[key] : prodIds[key];
      const pid = `demo-purchase-${String((purchaseSeq += 1)).padStart(5, "0")}`;
      const totalCost = Math.round(qty * unitCost);
      db.prepare(
        "INSERT INTO inventory_movements (id, business_id, product_id, outlet_id, type, qty_delta, unit_cost, ref_type, ref_id, expires_at, business_date, created_by, created_at) VALUES (?, ?, ?, ?, 'purchase', ?, ?, 'purchase', ?, ?, ?, ?, ?)"
      ).run(pid, DEMO.businessId, productId, DEMO.outletId, qty, unitCost, pid, expiresAt, date, DEMO.userId, jakartaIso(date, time));
      db.prepare("UPDATE products SET cost_per_unit = ?, updated_at = ? WHERE id = ?").run(unitCost, jakartaIso(date, time), productId);
      counts.purchases += 1;
      counts.inventory_movements += 1;
      if (date >= addDays(end, -45)) logAudit(date, time, "stock.purchase", "inventory_movement", pid, { product_id: productId, qty, unit_cost: unitCost, total_cost: totalCost });
      return totalCost;
    };

    const insertMovement = (date, time, key, type, qtyDelta, unitCost, reason, refType, refId) => {
      const isIng = ingByKey[key];
      const productId = isIng ? ingIds[key] : prodIds[key];
      const id = `demo-mov-${type}-${String((purchaseSeq += 1)).padStart(5, "0")}`;
      db.prepare(
        "INSERT INTO inventory_movements (id, business_id, product_id, outlet_id, type, qty_delta, unit_cost, ref_type, ref_id, reason, business_date, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(id, DEMO.businessId, productId, DEMO.outletId, type, Math.round(qtyDelta * 1e6) / 1e6, unitCost, refType, refId, reason, date, DEMO.userId, jakartaIso(date, time));
      counts.inventory_movements += 1;
    };

    const insertExpense = (date, time, categoryName, amount, paidFrom, note) => {
      const eid = `demo-exp-${String((expenseSeq += 1)).padStart(5, "0")}`;
      db.prepare(
        "INSERT INTO expenses (id, business_id, outlet_id, category_id, amount, business_date, paid_from, note, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'recorded', ?, ?)"
      ).run(eid, DEMO.businessId, DEMO.outletId, expenseCatIds[categoryName], amount, date, paidFrom, note, DEMO.userId, jakartaIso(date, time));
      counts.expenses += 1;
      if (date >= addDays(end, -45) || amount >= 1000000) logAudit(date, time, "expense.create", "expense", eid, { amount, paid_from: paidFrom, category: categoryName });
    };

    const hppFor = (key) => {
      const p = prodByKey[key];
      if (HPP_FIXED[key] !== undefined) return HPP_FIXED[key];
      const items = p.recipe.map(([k, q]) => ({ qty: q, unitCost: currentCost.get(k) }));
      return computeRecipeHpp({ items, wastePct: p.waste, yieldQty: 1 });
    };

    const insertSale = (date, time, seq, planned, voided) => {
      const txId = `demo-trx-${String((seqGlobal += 1)).padStart(6, "0")}`;
      const receiptNo = `TRX-${compactDate(date)}-${String(seq).padStart(4, "0")}`;
      const lines = planned.items.map(([key, qty]) => {
        const p = prodByKey[key];
        return { key, qty, product: p, hpp: hppFor(key), line: lineTotal(p.price, qty) };
      });
      const totals = saleTotals({ items: lines.map((l) => ({ qty: l.qty, unitPrice: l.product.price })), discountTotal: planned.discount });
      let amountPaid;
      let change = 0;
      let isPaid = 1;
      if (planned.method === "unpaid") {
        isPaid = 0;
        amountPaid = 0;
      } else if (planned.method === "cash") {
        const round = rng() < 0.5 ? 5000 : 10000;
        amountPaid = Math.ceil(totals.total / round) * round;
        change = amountPaid - totals.total;
      } else {
        amountPaid = totals.total;
      }
      const createdAt = jakartaIso(date, time);
      db.prepare(
        "INSERT INTO transactions (id, business_id, outlet_id, receipt_no, business_date, created_by, subtotal, discount_total, total, payment_method, amount_paid, change, is_paid, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(
        txId, DEMO.businessId, DEMO.outletId, receiptNo, date, DEMO.userId, totals.subtotal, totals.discountTotal, totals.total,
        planned.method, amountPaid, change, isPaid, voided ? "voided" : "completed", voided ? "Salah input kasir" : null, createdAt
      );
      // Aggregate ingredient usage per transaction (one sale movement per ingredient per sale).
      const usageByKey = new Map();
      for (const l of lines) {
        db.prepare("INSERT INTO transaction_items (id, transaction_id, product_id, name_snapshot, qty, unit_price_snapshot, hpp_snapshot, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
          `demo-ti-${String(counts.transaction_items + 1).padStart(6, "0")}`,
          txId, prodIds[l.key], l.product.name, l.qty, l.product.price, l.hpp, l.line
        );
        counts.transaction_items += 1;
        // Stock usage: recipe ingredients, or the tracked product itself.
        const usage = l.product.recipe.length ? l.product.recipe.map(([k, q]) => [k, q * l.qty]) : [[l.key, l.qty]];
        for (const [k, used] of usage) usageByKey.set(k, (usageByKey.get(k) || 0) + used);
      }
      for (const [k, used] of usageByKey) {
        const unitCost = currentCost.get(k) ?? 0;
        const signed = -Math.round(used * 1e6) / 1e6;
        if (voided) {
          // Voided sales keep their own movement pair, so net stock effect is zero.
          insertMovement(date, time, k, "sale", signed, unitCost, null, "transaction", txId);
          insertMovement(date, time, k, "sale_reversal", -signed, unitCost, "Salah input kasir", "void", txId);
        } else {
          // Completed sales are written as one aggregated stock movement per ingredient per day.
          dayUsage.set(k, (dayUsage.get(k) || 0) + used);
          stock.set(k, (stock.get(k) || 0) - used);
        }
      }
      counts.transactions += 1;
      if (voided) {
        counts.voided_transactions += 1;
        logAudit(date, time, "sale.void", "transaction", txId, { reason: "Salah input kasir", total: totals.total });
      } else if (date >= addDays(end, -7)) {
        logAudit(date, time, "sale.create", "transaction", txId, { receipt_no: receiptNo, total: totals.total, payment_method: planned.method });
      }
      return { totals, method: planned.method, isPaid, voided };
    };

    // ---- daily simulation ----
    const totalDays = daysBetween(DEMO.start, end);
    for (let d = 0; d <= totalDays; d += 1) {
      const date = addDays(DEMO.start, d);
      const progress = totalDays > 0 ? d / totalDays : 0;
      const year = Number(date.slice(0, 4));
      const month = Number(date.slice(5, 7));
      const dom = Number(date.slice(8, 10));
      const season = isRamadanLebaran(date);
      const weights = productWeights(progress, date);

      // update ingredient costs for today's date (used for purchases below)
      for (const ing of INGREDIENTS) currentCost.set(ing.key, ingredientCostAt(ing.key, date));
      dayUsage.clear();

      // 1) Plan today's transactions (completed only; voided added separately with zero net stock)
      const baseTx = 8.5 + 9.5 * progress;
      const expected = baseTx * dayFactor(date, progress);
      let txCount = Math.round(expected + (rng() * 2 - 1) * 1.1);
      if (season === "lebaran") txCount = Math.max(2, Math.round(txCount));
      txCount = Math.max(3, txCount);
      const plannedSales = [];
      for (let i = 0; i < txCount; i += 1) {
        const itemCount = rng() < 0.45 ? 1 : rng() < 0.8 ? 2 : 3;
        const chosen = new Set();
        const items = [];
        for (let k = 0; k < itemCount; k += 1) {
          const key = weightedPick(rng, weights, chosen);
          chosen.add(key);
          const qty = rng() < 0.68 ? 1 : rng() < 0.9 ? 2 : 3;
          items.push([key, qty]);
        }
        const method = pickPayment(rng);
        let discount = 0;
        if (rng() < 0.09) {
          const subtotal = items.reduce((s, [k, q]) => s + prodByKey[k].price * q, 0);
          discount = Math.max(500, Math.round((subtotal * 0.1) / 500) * 500);
        }
        plannedSales.push({ items, method, discount });
      }

      // 2) Stock replenishment: purchase before selling so stock never goes negative.
      const needs = new Map();
      for (const sale of plannedSales) {
        for (const [key, qty] of sale.items) {
          const p = prodByKey[key];
          const usage = p.recipe.length ? p.recipe.map(([k, q]) => [k, q * qty]) : [[key, qty]];
          for (const [k, used] of usage) needs.set(k, (needs.get(k) || 0) + used);
        }
      }
      const purchaseKeys = [];
      for (const ing of INGREDIENTS) purchaseKeys.push({ key: ing.key, ing });
      purchaseKeys.push({ key: "airMineral", ing: { key: "airMineral", unit: "botol", min: 12, pack: 24, expires: null } });
      let purchaseHour = 6;
      const purchaseTimes = ["06:10:00", "06:25:00", "06:40:00", "06:55:00", "07:10:00", "07:25:00", "07:40:00", "07:55:00", "08:10:00", "08:25:00", "08:40:00", "08:55:00", "09:10:00", "09:25:00", "09:40:00", "09:55:00", "10:10:00"];
      for (const { key, ing } of purchaseKeys) {
        const need = needs.get(key) || 0;
        const onHand = stock.get(key) || 0;
        const reserve = key === "airMineral" ? 12 : ing.min;
        // Buy when stock cannot cover today's need plus reserve, or at the start.
        if (onHand >= need + reserve && d > 0) continue;
        const target = need * 7 + reserve * 2 + (rng() - 0.5) * need * 1.5;
        let buyQty = Math.max(need + reserve - onHand, target - onHand);
        buyQty = Math.max(ing.pack, Math.ceil(buyQty / ing.pack) * ing.pack);
        buyQty = Math.round(buyQty * 1000) / 1000;
        const unitCost = key === "airMineral" ? 1900 + year * 40 : currentCost.get(key);
        const expiresAt = ing.expires ? addDays(date, ing.expires) : null;
        const time = purchaseTimes[purchaseHour % purchaseTimes.length];
        purchaseHour += 1;
        insertPurchase(date, time, key, buyQty, unitCost, expiresAt);
        if (key === "airMineral") currentCost.set(key, unitCost);
        stock.set(key, onHand + buyQty);
      }

      // 3) Insert completed sales with times spread across opening hours (09:00–21:30).
      let cashSales = 0;
      const n = plannedSales.length;
      for (let i = 0; i < n; i += 1) {
        const minutes = 9 * 60 + Math.floor((i / Math.max(1, n)) * 12.5 * 60) + Math.floor(rng() * 25);
        const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
        const mm = String(minutes % 60).padStart(2, "0");
        const res = insertSale(date, `${hh}:${mm}:00`, i + 1, plannedSales[i], false);
        if (res.method === "cash" && res.isPaid) cashSales += res.totals.total;
      }

      // Daily aggregated sale movements for completed sales (same totals as per-sale movements).
      for (const [k, used] of dayUsage) {
        insertMovement(date, "21:15:00", k, "sale", -Math.round(used * 1e6) / 1e6, currentCost.get(k) ?? 0, null, "sale_day", `day-${date}`);
      }

      // 4) Occasional voided transaction (same business day, excluded from reports; stock net zero).
      if (rng() < 0.012 && dom !== 17) {
        const key = weightedPick(rng, weights, new Set());
        insertSale(date, "21:05:00", n + 1, { items: [[key, 1]], method: "cash", discount: 0 }, true);
      }

      // 5) Waste (perishable ingredients, occasional).
      if (rng() < 0.085 && stock.size > 0) {
        const perishables = INGREDIENTS.filter((i) => i.expires && (stock.get(i.key) || 0) > i.min * 0.5);
        if (perishables.length > 0) {
          const ing = perishables[Math.floor(rng() * perishables.length)];
          const onHand = stock.get(ing.key);
          const rawWaste = onHand * (0.01 + rng() * 0.025);
          const wasteQty = ing.unit === "g" || ing.unit === "ml" ? Math.max(50, Math.round(rawWaste / 50) * 50) : Math.max(1, Math.round(rawWaste));
          const qty = Math.min(onHand, wasteQty);
          if (qty > 0) {
            const reason = ["Basi", "Rusak saat penyimpanan", "Tumpah"][Math.floor(rng() * 3)];
            const wtime = "21:20:00";
            const wid = `demo-waste-${String((wasteSeq += 1)).padStart(4, "0")}`;
            insertMovement(date, wtime, ing.key, "waste", -qty, currentCost.get(ing.key), reason, "waste", wid);
            stock.set(ing.key, onHand - qty);
            counts.waste += 1;
            if (date >= addDays(end, -45)) logAudit(date, wtime, "stock.waste", "product", ingIds[ing.key], { qty, reason });
          }
        }
      }

      // 6) Stock opname on the last day of each month (reconciles physical count to book stock).
      const nextDate = addDays(date, 1);
      if (nextDate.slice(5, 7) !== date.slice(5, 7)) {
        const otime = "21:40:00";
        for (const ing of INGREDIENTS) {
          const onHand = stock.get(ing.key) || 0;
          const drift = 1 + (rng() - 0.5) * 0.02;
          const raw = onHand * drift;
          const counted = ing.unit === "g" || ing.unit === "ml" ? Math.max(0, Math.round(raw / 10) * 10) : Math.max(0, Math.round(raw));
          const delta = Math.round((counted - onHand) * 1e6) / 1e6;
          if (Math.abs(delta) < 1e-9) continue;
          const oid = `demo-opname-${String((opnameSeq += 1)).padStart(4, "0")}`;
          insertMovement(date, otime, ing.key, "opname", delta, currentCost.get(ing.key), "Opname akhir bulan", "opname", oid);
          stock.set(ing.key, counted);
          counts.opname += 1;
          if (date >= addDays(end, -100)) logAudit(date, otime, "stock.opname", "product", ingIds[ing.key], { before: onHand, counted, delta });
        }
      }

      // 7) Expenses: monthly fixed costs + routine variable costs.
      let cashExpenses = 0;
      const addExp = (time, cat, amount, paidFrom, note) => {
        insertExpense(date, time, cat, amount, paidFrom, note);
        if (paidFrom === "till") cashExpenses += amount;
      };
      const gaji = year === 2024 ? 2400000 : year === 2025 ? 3200000 : 4200000;
      const sewa = year === 2024 ? 1400000 : year === 2025 ? 1600000 : 1800000;
      if (dom === 1) {
        addExp("08:30:00", "Sewa", sewa, "other", "Sewa tempat bulanan");
        addExp("08:35:00", "Gaji", gaji, "other", "Gaji karyawan bulanan");
      }
      if (dom === 5) {
        const baseUtil = year === 2024 ? 390000 : year === 2025 ? 450000 : 520000;
        const util = Math.round((baseUtil * (1 + (month === 12 || month === 7 ? 0.18 : 0) + rng() * 0.16)) / 1000) * 1000;
        addExp("10:15:00", "Listrik & Air", util, "other", "Tagihan listrik dan air");
      }
      if (dom === 10 || dom === 24) {
        const kemasan = Math.round((140000 + rng() * 160000) / 1000) * 1000;
        addExp("11:05:00", "Kemasan", kemasan, "till", "Beli cup, kardus, dan kantong");
      }
      if (rng() < 0.32) {
        const r = rng();
        const amount = Math.round((r < 0.6 ? 20000 + rng() * 9000 : r < 0.9 ? 15000 + rng() * 30000 : 55000 + rng() * 90000) / 1000) * 1000;
        const cat = r < 0.6 ? "Lainnya" : r < 0.9 ? "Kemasan" : "Lainnya";
        const note = r < 0.6 ? "Beli gas 3 kg" : r < 0.9 ? "Kebersihan dan tisu" : "Perbaikan peralatan kecil";
        addExp("14:20:00", cat, amount, rng() < 0.7 ? "till" : "other", note);
      }

      // 8) Daily closing (all days except the final day, which stays open for the user).
      if (d < totalDays) {
        let diff = 0;
        if (rng() < 0.05 && d < totalDays - 3) {
          diff = (rng() < 0.5 ? -1 : 1) * Math.round((2000 + rng() * 13000) / 1000) * 1000;
        }
        const expectedCash = openingCash + cashSales - cashExpenses;
        const counted = Math.max(0, expectedCash + diff);
        const cid = `demo-closing-${String((closingSeq += 1)).padStart(5, "0")}`;
        db.prepare(
          "INSERT INTO daily_closings (id, business_id, outlet_id, business_date, opening_cash, expected_cash, counted_cash, difference, note, closed_by, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        ).run(cid, DEMO.businessId, DEMO.outletId, date, openingCash, expectedCash, counted, counted - expectedCash, counted - expectedCash === 0 ? null : "Selisih kas saat hitung akhir hari", DEMO.userId, jakartaIso(date, "22:15:00"));
        counts.daily_closings += 1;
        openingCash = counted;
      }
    }
  });

  return {
    created: true,
    reset: Boolean(reset && existing.length > 0),
    business_id: DEMO.businessId,
    user_id: DEMO.userId,
    phone: DEMO.phone,
    pin: DEMO.pin,
    business_name: DEMO.businessName,
    from: DEMO.start,
    to: end,
    counts,
    reset_by: actorUserId || null,
  };
}
