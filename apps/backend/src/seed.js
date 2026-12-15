// Development seed. Runs only on an empty database. Never deletes or overwrites data.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { openDb } from "./db.js";
import { DEFAULT_DB_PATH } from "./server.js";
import { hashPin, newId } from "./lib/crypto.js";
import { businessDate, nowIso, addDays } from "./lib/dates.js";

const dbPath = process.env.DB_PATH || DEFAULT_DB_PATH;
if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
const db = openDb(dbPath);

if (db.prepare("SELECT COUNT(*) AS n FROM users").get().n > 0) {
  console.log("Database sudah berisi data. Seed dilewati (data tidak diubah).");
  process.exit(0);
}

const now = nowIso();
const ownerId = newId();
const businessId = newId();
const outletId = newId();
const tz = "Asia/Jakarta";
const today = businessDate(new Date(), tz, 0);
const d1 = addDays(today, -1);
const d2 = addDays(today, -2);

db.exec("BEGIN");
try {
  db.prepare("INSERT INTO users (id, phone, name, pin_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(ownerId, "081234567890", "Bu Sari", hashPin("1234"), now);
  db.prepare("INSERT INTO businesses (id, name, sector, timezone, address, phone, created_at, updated_at) VALUES (?, ?, 'kuliner', ?, ?, ?, ?, ?)").run(businessId, "Warung Bu Sari", tz, "Jl. Melati No. 1, Bandung", "081234567890", now, now);
  db.prepare("INSERT INTO outlets (id, business_id, name, created_at) VALUES (?, ?, 'Outlet Utama', ?)").run(outletId, businessId, now);
  db.prepare("INSERT INTO business_members (id, business_id, user_id, role, created_at) VALUES (?, ?, ?, 'owner', ?)").run(newId(), businessId, ownerId, now);
  const pcat = newId(); const mcat = newId(); const ecat = newId();
  db.prepare("INSERT INTO categories (id, business_id, name, kind, created_at) VALUES (?, ?, 'Makanan', 'product', ?)").run(pcat, businessId, now);
  db.prepare("INSERT INTO categories (id, business_id, name, kind, created_at) VALUES (?, ?, 'Minuman', 'product', ?)").run(mcat, businessId, now);
  db.prepare("INSERT INTO categories (id, business_id, name, kind, created_at) VALUES (?, ?, 'Bahan Baku', 'expense', ?)").run(ecat, businessId, now);

  // Ingredients (cost per base unit)
  const ing = {};
  const addIng = (key, name, unit, cost, min) => {
    const id = newId();
    ing[key] = id;
    db.prepare("INSERT INTO products (id, business_id, kind, name, unit, hpp_mode, cost_per_unit, track_stock, min_stock, active, created_at, updated_at) VALUES (?, ?, 'ingredient', ?, ?, 'fixed', ?, 1, ?, 1, ?, ?)").run(id, businessId, name, unit, cost, min, now, now);
  };
  addIng("kopi", "Kopi bubuk", "g", 120, 500);
  addIng("susu", "Susu UHT", "ml", 20, 2000);
  addIng("gula", "Gula pasir", "g", 16, 1000);
  addIng("es", "Es batu", "g", 1, 2000);
  addIng("cup", "Cup plastik", "pcs", 800, 50);
  addIng("mie", "Mie kuning", "g", 14, 3000);
  addIng("telur", "Telur ayam", "butir", 2500, 20);
  addIng("sayur", "Sayur kol", "g", 12, 1500);
  addIng("minyak", "Minyak goreng", "ml", 18, 1000);
  addIng("teh", "Teh celup", "pcs", 500, 50);

  // Menu products
  const prod = {};
  const addProd = (key, name, cat, price, unit) => {
    const id = newId();
    prod[key] = id;
    db.prepare("INSERT INTO products (id, business_id, kind, category_id, name, unit, price, hpp_mode, fixed_hpp, track_stock, active, created_at, updated_at) VALUES (?, ?, 'product', ?, ?, ?, ?, 'fixed', 0, 0, 1, ?, ?)").run(id, businessId, cat, name, unit, price, now, now);
  };
  addProd("kopiSusu", "Es Kopi Susu", mcat, 15000, "gelas");
  addProd("tehManis", "Teh Manis", mcat, 6000, "gelas");
  addProd("mieGoreng", "Mie Goreng", pcat, 18000, "porsi");
  addProd("telurBalado", "Telur Balado", pcat, 15000, "porsi");
  addProd("nasiGoreng", "Nasi Goreng", pcat, 20000, "porsi");
  addProd("airMineral", "Air Mineral", mcat, 5000, "botol");

  const recipes = {
    kopiSusu: { yield: 1, waste: 5, items: [["kopi", 15], ["susu", 150], ["gula", 15], ["es", 100], ["cup", 1]] },
    tehManis: { yield: 1, waste: 3, items: [["teh", 1], ["gula", 20], ["es", 80], ["cup", 1]] },
    mieGoreng: { yield: 1, waste: 5, items: [["mie", 150], ["telur", 1], ["sayur", 30], ["minyak", 15]] },
    telurBalado: { yield: 1, waste: 5, items: [["telur", 2], ["minyak", 10], ["sayur", 20]] },
  };
  for (const [key, r] of Object.entries(recipes)) {
    const recipeId = newId();
    const base = r.items.reduce((s, [k, q]) => s + q * db.prepare("SELECT cost_per_unit FROM products WHERE id = ?").get(ing[k]).cost_per_unit, 0);
    const hpp = Math.floor((base * (1 + r.waste / 100)) / r.yield + 0.5);
    db.prepare("INSERT INTO recipes (id, business_id, product_id, yield_qty, waste_pct, computed_hpp, computed_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(recipeId, businessId, prod[key], r.yield, r.waste, hpp, now);
    for (const [k, q] of r.items) db.prepare("INSERT INTO recipe_items (id, recipe_id, ingredient_id, qty) VALUES (?, ?, ?, ?)").run(newId(), recipeId, ing[k], q);
    db.prepare("UPDATE products SET hpp_mode = 'recipe' WHERE id = ?").run(prod[key]);
  }
  db.prepare("UPDATE products SET fixed_hpp = 8000 WHERE id = ?").run(prod.nasiGoreng);
  db.prepare("UPDATE products SET fixed_hpp = 2500, track_stock = 1, min_stock = 12 WHERE id = ?").run(prod.airMineral);

  // Stock purchases
  const buy = (key, qty, cost, date, expires = null) => {
    const p = db.prepare("SELECT * FROM products WHERE id = ?").get(ing[key] || prod[key]);
    const unitCost = Math.round(cost / qty);
    const pid = newId();
    db.prepare("INSERT INTO inventory_movements (id, business_id, product_id, outlet_id, type, qty_delta, unit_cost, ref_type, ref_id, expires_at, business_date, created_by, created_at) VALUES (?, ?, ?, ?, 'purchase', ?, ?, 'purchase', ?, ?, ?, ?, ?)").run(pid, businessId, p.id, outletId, qty, unitCost, pid, expires, date, ownerId, now);
    db.prepare("UPDATE products SET cost_per_unit = ? WHERE id = ?").run(unitCost, p.id);
  };
  buy("kopi", 1000, 120000, d2);
  buy("susu", 5000, 100000, d2, addDays(today, 4));
  buy("gula", 3000, 48000, d2);
  buy("mie", 5000, 70000, d2, addDays(today, 20));
  buy("telur", 60, 63000, d2, addDays(today, 5));
  buy("sayur", 2000, 24000, d1, addDays(today, 2));
  buy("minyak", 2000, 36000, d2);
  buy("teh", 100, 50000, d2);
  buy("cup", 200, 160000, d2);
  buy("airMineral", 48, 120000, d2);
  // Keep seed prices aligned with recipe costs used above.
  db.prepare("UPDATE products SET cost_per_unit = 120 WHERE id = ?").run(ing.kopi);
  db.prepare("UPDATE products SET cost_per_unit = 20 WHERE id = ?").run(ing.susu);
  db.prepare("UPDATE products SET cost_per_unit = 14 WHERE id = ?").run(ing.mie);
  db.prepare("UPDATE products SET cost_per_unit = 1050 WHERE id = ?").run(ing.telur);
  db.prepare("UPDATE products SET cost_per_unit = 12 WHERE id = ?").run(ing.sayur);
  db.prepare("UPDATE products SET cost_per_unit = 18 WHERE id = ?").run(ing.minyak);
  db.prepare("UPDATE products SET cost_per_unit = 800 WHERE id = ?").run(ing.cup);

  // Recompute recipe HPP after purchases changed costs
  for (const [key, r] of Object.entries(recipes)) {
    const base = r.items.reduce((s, [k, q]) => s + q * db.prepare("SELECT cost_per_unit FROM products WHERE id = ?").get(ing[k]).cost_per_unit, 0);
    db.prepare("UPDATE recipes SET computed_hpp = ? WHERE product_id = ?").run(Math.floor((base * (1 + r.waste / 100)) / r.yield + 0.5), prod[key]);
  }

  const sell = (date, method, paid, lines, seq, discount = 0) => {
    const tid = newId();
    let subtotal = 0;
    const parsed = lines.map(([k, qty]) => {
      const p = db.prepare("SELECT * FROM products WHERE id = ?").get(prod[k]);
      const rec = db.prepare("SELECT computed_hpp FROM recipes WHERE product_id = ?").get(prod[k]);
      const hpp = rec ? rec.computed_hpp : p.fixed_hpp;
      subtotal += p.price * qty;
      return { p, qty, hpp, line: p.price * qty };
    });
    const total = subtotal - discount;
    const change = method === "cash" && paid ? paid - total : 0;
    db.prepare("INSERT INTO transactions (id, business_id, outlet_id, receipt_no, business_date, created_by, subtotal, discount_total, total, payment_method, amount_paid, change, is_paid, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)").run(tid, businessId, outletId, `TRX-${date.replaceAll("-", "")}-${String(seq).padStart(4, "0")}`, date, ownerId, subtotal, discount, total, method, paid, change, method === "unpaid" ? 0 : 1, now);
    for (const { p, qty, hpp, line } of parsed) {
      db.prepare("INSERT INTO transaction_items (id, transaction_id, product_id, name_snapshot, qty, unit_price_snapshot, hpp_snapshot, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(newId(), tid, p.id, p.name, qty, p.price, hpp, line);
    }
  };
  sell(d2, "cash", 100000, [["kopiSusu", 2], ["mieGoreng", 2], ["tehManis", 1]], 1);
  sell(d1, "cash", 50000, [["kopiSusu", 2], ["telurBalado", 1]], 1);
  sell(d1, "qris", 36000, [["mieGoreng", 2]], 2);
  sell(today, "cash", 50000, [["kopiSusu", 2], ["airMineral", 2]], 1);
  sell(today, "qris", 20000, [["nasiGoreng", 1]], 2);
  sell(today, "unpaid", 0, [["mieGoreng", 1]], 3);

  db.prepare("INSERT INTO expenses (id, business_id, outlet_id, category_id, amount, business_date, paid_from, note, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, 'till', ?, 'recorded', ?, ?)").run(newId(), businessId, outletId, ecat, 10000, today, "Beli es batu", ownerId, now);
  db.prepare("INSERT INTO expenses (id, business_id, outlet_id, category_id, amount, business_date, paid_from, note, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, 'other', ?, 'recorded', ?, ?)").run(newId(), businessId, outletId, ecat, 30000, d1, "Beli gas", ownerId, now);
  db.exec("COMMIT");
} catch (err) {
  db.exec("ROLLBACK");
  console.error("Seed gagal:", err.message, err.stack);
  process.exit(1);
}
console.log(`Seed selesai. Masuk dengan HP 081234567890 dan PIN 1234. Database: ${dbPath}`);
db.close();
