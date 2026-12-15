import { audit, tx } from "../db.js";
import { badRequest, conflict, notFound, unprocessable } from "../errors.js";
import { newId } from "../lib/crypto.js";
import { nowIso } from "../lib/dates.js";
import { computeRecipeHpp, knownUnits, profitMarginPercent } from "../lib/hpp.js";
import { stockOnHand, stockLevels } from "../lib/stock.js";
import * as v from "../lib/validate.js";
import { requireBusiness } from "./auth.js";

const HPP_NOTICE = "Laba kotor belum memasukkan biaya bersama seperti sewa, gaji, listrik, dan operasional lain.";

function ownedProduct(db, businessId, id) {
  const p = db.prepare("SELECT * FROM products WHERE id = ? AND business_id = ?").get(id, businessId);
  if (!p) throw notFound("Produk tidak ditemukan.");
  return p;
}

export function loadRecipe(db, businessId, productId) {
  const recipe = db.prepare("SELECT * FROM recipes WHERE product_id = ? AND business_id = ?").get(productId, businessId);
  if (!recipe) return null;
  const items = db
    .prepare(
      `SELECT ri.id, ri.ingredient_id, ri.qty, p.name, p.unit, p.cost_per_unit
       FROM recipe_items ri JOIN products p ON p.id = ri.ingredient_id
       WHERE ri.recipe_id = ? ORDER BY p.name`
    )
    .all(recipe.id)
    .map((r) => ({ ...r, qty: Number(r.qty) }));
  return { ...recipe, yield_qty: Number(recipe.yield_qty), waste_pct: Number(recipe.waste_pct), items };
}

export function computeProductHpp(db, businessId, product) {
  if (product.kind === "ingredient") return { hpp: product.cost_per_unit, source: "ingredient_cost", missing_price: false };
  if (product.hpp_mode === "recipe") {
    const recipe = loadRecipe(db, businessId, product.id);
    if (!recipe || recipe.items.length === 0) return { hpp: 0, source: "recipe_missing", missing_price: true };
    const missing = recipe.items.some((it) => it.cost_per_unit <= 0);
    let hpp = 0;
    try {
      hpp = computeRecipeHpp({ items: recipe.items.map((it) => ({ qty: it.qty, unitCost: it.cost_per_unit })), wastePct: recipe.waste_pct, yieldQty: recipe.yield_qty });
    } catch {
      return { hpp: 0, source: "recipe_invalid", missing_price: true };
    }
    if (recipe.computed_hpp !== hpp) {
      db.prepare("UPDATE recipes SET computed_hpp = ?, computed_at = ? WHERE id = ?").run(hpp, nowIso(), recipe.id);
    }
    return { hpp, source: "recipe", missing_price: missing };
  }
  return { hpp: product.fixed_hpp, source: "fixed", missing_price: false };
}

function serializeProduct(db, businessId, p, levels = null) {
  const { hpp, source, missing_price } = computeProductHpp(db, businessId, p);
  const stock = levels ? (levels.get(p.id) ?? 0) : stockOnHand(db, businessId, p.id);
  const isMenu = p.kind === "product";
  return {
    id: p.id,
    kind: p.kind,
    category_id: p.category_id,
    name: p.name,
    unit: p.unit,
    price: p.price,
    hpp_mode: p.hpp_mode,
    fixed_hpp: p.fixed_hpp,
    cost_per_unit: p.cost_per_unit,
    hpp,
    hpp_source: source,
    hpp_warning: missing_price ? "Harga bahan belum lengkap. HPP belum akurat." : null,
    gross_profit: isMenu ? p.price - hpp : null,
    margin_percent: isMenu && p.price > 0 ? Math.round(profitMarginPercent(p.price, hpp) * 10) / 10 : null,
    track_stock: Boolean(p.track_stock),
    min_stock: Number(p.min_stock),
    stock: Math.round(stock * 1000) / 1000,
    low_stock: (p.kind === "ingredient" || p.track_stock) ? stock <= Number(p.min_stock) : false,
    active: Boolean(p.active),
    hpp_notice: HPP_NOTICE,
  };
}

export function registerCatalogRoutes(router) {
  router.add("GET", "/v1/categories", ({ db, query, session }) => {
    const businessId = requireBusiness(session);
    const kind = v.enumm(query.kind, "Jenis kategori", ["product", "expense"], { optional: true });
    const rows = kind
      ? db.prepare("SELECT id, name, kind FROM categories WHERE business_id = ? AND kind = ? ORDER BY name").all(businessId, kind)
      : db.prepare("SELECT id, name, kind FROM categories WHERE business_id = ? ORDER BY kind, name").all(businessId);
    return { body: { categories: rows } };
  });

  router.add(
    "POST",
    "/v1/categories",
    ({ db, body, session }) => {
      const businessId = requireBusiness(session);
      const name = v.str(body.name, "Nama kategori", { min: 2, max: 40 });
      const kind = v.enumm(body.kind || "product", "Jenis kategori", ["product", "expense"]);
      const exists = db.prepare("SELECT id FROM categories WHERE business_id = ? AND kind = ? AND lower(name) = lower(?)").get(businessId, kind, name);
      if (exists) throw conflict("Kategori dengan nama itu sudah ada.");
      const id = newId();
      db.prepare("INSERT INTO categories (id, business_id, name, kind, created_at) VALUES (?, ?, ?, ?, ?)").run(id, businessId, name, kind, nowIso());
      return { status: 201, body: { category: { id, name, kind } } };
    },
    { roles: ["owner"] }
  );

  router.add("GET", "/v1/products", ({ db, query, session }) => {
    const businessId = requireBusiness(session);
    const kind = v.enumm(query.kind, "Jenis", ["product", "ingredient"], { optional: true }) || "product";
    const q = typeof query.q === "string" ? query.q.trim().toLowerCase().slice(0, 60) : "";
    const includeArchived = query.include_archived === "1";
    let rows = db.prepare("SELECT * FROM products WHERE business_id = ? AND kind = ? ORDER BY name COLLATE NOCASE").all(businessId, kind);
    if (!includeArchived) rows = rows.filter((p) => p.active);
    if (q) rows = rows.filter((p) => p.name.toLowerCase().includes(q));
    const levels = stockLevels(db, businessId);
    return { body: { products: rows.map((p) => serializeProduct(db, businessId, p, levels)) } };
  });

  router.add("GET", "/v1/products/:id", ({ db, params, session }) => {
    const businessId = requireBusiness(session);
    const p = ownedProduct(db, businessId, params.id);
    const out = serializeProduct(db, businessId, p);
    if (p.hpp_mode === "recipe") out.recipe = loadRecipe(db, businessId, p.id);
    return { body: { product: out } };
  });

  function parseProductFields(body, { partial = false, existing = null } = {}) {
    const has = (k) => body[k] !== undefined;
    const name = has("name") ? v.str(body.name, "Nama produk", { min: 2, max: 80 }) : existing ? existing.name : (() => { throw badRequest("Nama produk wajib diisi."); })();
    const unit = has("unit") ? v.str(body.unit, "Satuan", { min: 1, max: 20 }) : existing ? existing.unit : "porsi";
    if (!knownUnits().includes(unit)) throw badRequest(`Satuan tidak dikenal. Pilih salah satu: ${knownUnits().join(", ")}.`);
    const price = has("price") ? v.int(body.price, "Harga jual", { min: 0 }) : existing ? existing.price : 0;
    const fixedHpp = has("fixed_hpp") ? v.int(body.fixed_hpp, "HPP tetap", { min: 0 }) : existing ? existing.fixed_hpp : 0;
    const costPerUnit = has("cost_per_unit") ? v.int(body.cost_per_unit, "Harga modal per satuan", { min: 0 }) : existing ? existing.cost_per_unit : 0;
    const minStock = has("min_stock") ? v.num(body.min_stock, "Stok minimum", { min: 0 }) : existing ? existing.min_stock : 0;
    const trackStock = has("track_stock") ? v.bool(body.track_stock, "Lacak stok") : existing ? Boolean(existing.track_stock) : false;
    return { name, unit, price, fixedHpp, costPerUnit, minStock, trackStock };
  }

  router.add(
    "POST",
    "/v1/products",
    ({ db, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const f = parseProductFields(body);
      let categoryId = null;
      if (body.category_id) {
        const cat = db.prepare("SELECT id FROM categories WHERE id = ? AND business_id = ? AND kind = 'product'").get(body.category_id, businessId);
        if (!cat) throw badRequest("Kategori produk tidak ditemukan.");
        categoryId = cat.id;
      }
      const id = newId();
      const now = nowIso();
      db.prepare(
        "INSERT INTO products (id, business_id, kind, category_id, name, unit, price, hpp_mode, fixed_hpp, cost_per_unit, track_stock, min_stock, active, created_at, updated_at) VALUES (?, ?, 'product', ?, ?, ?, ?, 'fixed', ?, 0, ?, ?, 1, ?, ?)"
      ).run(id, businessId, categoryId, f.name, f.unit, f.price, f.fixedHpp, f.trackStock ? 1 : 0, f.minStock, now, now);
      audit(db, { businessId, actorUserId: session.user_id, action: "product.create", entityType: "product", entityId: id, detail: { name: f.name, price: f.price }, ip });
      return { status: 201, body: { product: serializeProduct(db, businessId, ownedProduct(db, businessId, id)) } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "POST",
    "/v1/ingredients",
    ({ db, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const name = v.str(body.name, "Nama bahan", { min: 2, max: 80 });
      const unit = v.str(body.unit, "Satuan", { min: 1, max: 20 });
      if (!knownUnits().includes(unit)) throw badRequest(`Satuan tidak dikenal. Pilih salah satu: ${knownUnits().join(", ")}.`);
      const cost = v.int(body.cost_per_unit ?? 0, "Harga per satuan", { min: 0 });
      const minStock = v.num(body.min_stock ?? 0, "Stok minimum", { min: 0 });
      const id = newId();
      const now = nowIso();
      db.prepare(
        "INSERT INTO products (id, business_id, kind, name, unit, price, hpp_mode, fixed_hpp, cost_per_unit, track_stock, min_stock, active, created_at, updated_at) VALUES (?, ?, 'ingredient', ?, ?, 0, 'fixed', 0, ?, 1, ?, 1, ?, ?)"
      ).run(id, businessId, name, unit, cost, minStock, now, now);
      audit(db, { businessId, actorUserId: session.user_id, action: "ingredient.create", entityType: "product", entityId: id, detail: { name, unit, cost }, ip });
      return { status: 201, body: { product: serializeProduct(db, businessId, ownedProduct(db, businessId, id)) } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "PATCH",
    "/v1/products/:id",
    ({ db, params, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const p = ownedProduct(db, businessId, params.id);
      const f = parseProductFields(body, { partial: true, existing: p });
      let categoryId = p.category_id;
      if (body.category_id !== undefined) {
        if (body.category_id === null) categoryId = null;
        else {
          const cat = db.prepare("SELECT id FROM categories WHERE id = ? AND business_id = ? AND kind = 'product'").get(body.category_id, businessId);
          if (!cat) throw badRequest("Kategori produk tidak ditemukan.");
          categoryId = cat.id;
        }
      }
      if (p.kind === "ingredient") {
        db.prepare("UPDATE products SET name = ?, unit = ?, cost_per_unit = ?, min_stock = ?, updated_at = ? WHERE id = ? AND business_id = ?").run(f.name, f.unit, f.costPerUnit, f.minStock, nowIso(), p.id, businessId);
      } else {
        db.prepare("UPDATE products SET name = ?, category_id = ?, unit = ?, price = ?, fixed_hpp = ?, track_stock = ?, min_stock = ?, updated_at = ? WHERE id = ? AND business_id = ?").run(
          f.name, categoryId, f.unit, f.price, f.fixedHpp, f.trackStock ? 1 : 0, f.minStock, nowIso(), p.id, businessId
        );
      }
      audit(db, { businessId, actorUserId: session.user_id, action: "product.update", entityType: "product", entityId: p.id, detail: { before: { name: p.name, price: p.price, fixed_hpp: p.fixed_hpp, cost_per_unit: p.cost_per_unit }, after: f }, ip });
      return { body: { product: serializeProduct(db, businessId, ownedProduct(db, businessId, p.id)) } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "POST",
    "/v1/products/:id/archive",
    ({ db, params, session, ip }) => {
      const businessId = requireBusiness(session);
      const p = ownedProduct(db, businessId, params.id);
      db.prepare("UPDATE products SET active = 0, updated_at = ? WHERE id = ? AND business_id = ?").run(nowIso(), p.id, businessId);
      audit(db, { businessId, actorUserId: session.user_id, action: "product.archive", entityType: "product", entityId: p.id, ip });
      return { body: { ok: true } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "PUT",
    "/v1/products/:id/recipe",
    ({ db, params, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const p = ownedProduct(db, businessId, params.id);
      if (p.kind !== "product") throw badRequest("Resep hanya untuk produk jual, bukan bahan.");
      const yieldQty = v.num(body.yield_qty ?? 1, "Hasil produksi", { gt: 0, max: 100000 });
      const wastePct = v.num(body.waste_pct ?? 0, "Persentase waste", { min: 0, max: 100 });
      if (!Array.isArray(body.items) || body.items.length === 0) throw unprocessable("Resep harus berisi minimal satu bahan.");
      if (body.items.length > 100) throw badRequest("Resep terlalu panjang.");
      const seen = new Set();
      const items = [];
      for (const raw of body.items) {
        const ingId = v.str(raw.ingredient_id, "Bahan", { min: 1, max: 60 });
        if (seen.has(ingId)) throw badRequest("Bahan yang sama ditulis dua kali. Gabungkan jumlahnya.");
        seen.add(ingId);
        const ing = db.prepare("SELECT * FROM products WHERE id = ? AND business_id = ? AND kind = 'ingredient'").get(ingId, businessId);
        if (!ing) throw badRequest("Bahan tidak ditemukan atau bukan bahan baku.");
        const qty = v.num(raw.qty, "Jumlah bahan", { gt: 0, max: 1_000_000 });
        items.push({ ingredient_id: ing.id, qty, unitCost: ing.cost_per_unit, name: ing.name, unit: ing.unit });
      }
      const hpp = computeRecipeHpp({ items, wastePct, yieldQty });
      const existing = loadRecipe(db, businessId, p.id);
      const now = nowIso();
      tx(db, () => {
        let recipeId;
        if (existing) {
          recipeId = existing.id;
          db.prepare("UPDATE recipes SET yield_qty = ?, waste_pct = ?, computed_hpp = ?, computed_at = ? WHERE id = ?").run(yieldQty, wastePct, hpp, now, recipeId);
          db.prepare("DELETE FROM recipe_items WHERE recipe_id = ?").run(recipeId);
        } else {
          recipeId = newId();
          db.prepare("INSERT INTO recipes (id, business_id, product_id, yield_qty, waste_pct, computed_hpp, computed_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(recipeId, businessId, p.id, yieldQty, wastePct, hpp, now);
        }
        for (const it of items) {
          db.prepare("INSERT INTO recipe_items (id, recipe_id, ingredient_id, qty) VALUES (?, ?, ?, ?)").run(newId(), recipeId, it.ingredient_id, it.qty);
        }
        db.prepare("UPDATE products SET hpp_mode = 'recipe', updated_at = ? WHERE id = ?").run(now, p.id);
      });
      audit(db, {
        businessId, actorUserId: session.user_id, action: "recipe.update", entityType: "product", entityId: p.id,
        detail: { before: existing ? { yield_qty: existing.yield_qty, waste_pct: existing.waste_pct, items: existing.items.map((i) => ({ ingredient_id: i.ingredient_id, qty: i.qty })) } : null, after: { yield_qty: yieldQty, waste_pct: wastePct, hpp, items: items.map((i) => ({ ingredient_id: i.ingredient_id, qty: i.qty })) } }, ip,
      });
      return { body: { product: serializeProduct(db, businessId, ownedProduct(db, businessId, p.id)), recipe: loadRecipe(db, businessId, p.id) } };
    },
    { roles: ["owner"] }
  );
}
