import { audit, tx } from "../db.js";
import { badRequest, notFound, unprocessable } from "../errors.js";
import { newId } from "../lib/crypto.js";
import { nowIso } from "../lib/dates.js";
import { convertQty } from "../lib/hpp.js";
import { stockOnHand } from "../lib/stock.js";
import * as v from "../lib/validate.js";
import { assertDayOpen, resolveDate, resolveOutlet } from "../services.js";
import { requireBusiness } from "./auth.js";

function ownedStocked(db, businessId, id) {
  const p = db.prepare("SELECT * FROM products WHERE id = ? AND business_id = ?").get(id, businessId);
  if (!p) throw notFound("Bahan atau produk tidak ditemukan.");
  if (p.kind !== "ingredient" && !p.track_stock) throw badRequest(`${p.name} tidak dilacak stoknya.`);
  return p;
}

function insertMovement(db, { businessId, productId, outletId, type, qtyDelta, unitCost = 0, refType = null, refId = null, reason = null, expiresAt = null, date, userId, now }) {
  db.prepare(
    "INSERT INTO inventory_movements (id, business_id, product_id, outlet_id, type, qty_delta, unit_cost, ref_type, ref_id, reason, expires_at, business_date, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(newId(), businessId, productId, outletId, type, Math.round(qtyDelta * 1e6) / 1e6, unitCost, refType, refId, reason, expiresAt, date, userId, now);
}

export function registerInventoryRoutes(router) {
  router.add("GET", "/v1/inventory", ({ db, session }) => {
    const businessId = requireBusiness(session);
    const rows = db
      .prepare(
        `SELECT p.id, p.name, p.kind, p.unit, p.min_stock, p.cost_per_unit, p.track_stock,
                COALESCE((SELECT SUM(qty_delta) FROM inventory_movements m WHERE m.product_id = p.id AND m.business_id = p.business_id), 0) AS qty_on_hand
         FROM products p
         WHERE p.business_id = ? AND p.active = 1 AND (p.kind = 'ingredient' OR p.track_stock = 1)
         ORDER BY p.name COLLATE NOCASE`
      )
      .all(businessId)
      .map((r) => ({ ...r, qty_on_hand: Number(r.qty_on_hand), low_stock: Number(r.qty_on_hand) <= Number(r.min_stock) }));
    return { body: { inventory: rows } };
  });

  router.add(
    "POST",
    "/v1/inventory/purchases",
    ({ db, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const outletId = resolveOutlet(db, businessId, body.outlet_id);
      const date = resolveDate(db, businessId, outletId, body.business_date);
      assertDayOpen(db, outletId, date);
      const product = ownedStocked(db, businessId, v.str(body.product_id, "Bahan", { min: 1, max: 60 }));
      const qty = v.num(body.qty, "Jumlah beli", { gt: 0, max: 1_000_000 });
      const unit = v.str(body.unit || product.unit, "Satuan beli", { min: 1, max: 20 });
      const totalCost = v.int(body.total_cost, "Total harga beli", { min: 0 });
      const baseQty = convertQty(qty, unit, product.unit);
      if (baseQty <= 0) throw unprocessable("Jumlah tidak valid.");
      const unitCost = Math.round(totalCost / baseQty);
      const expiresAt = v.dateStr(body.expires_at, "Tanggal kedaluwarsa", { optional: true });
      const note = v.str(body.note, "Catatan", { optional: true, max: 200 });
      const now = nowIso();
      const purchaseId = newId();
      tx(db, () => {
        insertMovement(db, { businessId, productId: product.id, outletId, type: "purchase", qtyDelta: baseQty, unitCost, refType: "purchase", refId: purchaseId, reason: note, expiresAt, date, userId: session.user_id, now });
        db.prepare("UPDATE products SET cost_per_unit = ?, updated_at = ? WHERE id = ? AND business_id = ?").run(unitCost, now, product.id, businessId);
        audit(db, { businessId, actorUserId: session.user_id, action: "stock.purchase", entityType: "inventory_movement", entityId: purchaseId, detail: { product_id: product.id, qty: baseQty, unit_cost: unitCost, total_cost: totalCost, price_change: { before: product.cost_per_unit, after: unitCost } }, ip });
      });
      return {
        status: 201,
        body: {
          purchase_id: purchaseId,
          product_id: product.id,
          qty_base: baseQty,
          unit: product.unit,
          unit_cost: unitCost,
          total_cost: totalCost,
          qty_on_hand: stockOnHand(db, businessId, product.id),
          cost_changed: unitCost !== product.cost_per_unit,
        },
      };
    },
    { roles: ["owner", "cashier"] }
  );

  router.add(
    "POST",
    "/v1/inventory/opname",
    ({ db, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const product = ownedStocked(db, businessId, v.str(body.product_id, "Bahan", { min: 1, max: 60 }));
      const outletId = resolveOutlet(db, businessId, body.outlet_id);
      const date = resolveDate(db, businessId, outletId, body.business_date);
      assertDayOpen(db, outletId, date);
      const counted = v.num(body.counted_qty, "Jumlah hitung fisik", { min: 0, max: 1_000_000 });
      const reason = v.str(body.reason, "Alasan penyesuaian", { optional: true, max: 200 });
      const onHand = stockOnHand(db, businessId, product.id);
      const delta = counted - onHand;
      if (Math.abs(delta) < 1e-9) return { body: { ok: true, delta: 0, qty_on_hand: onHand } };
      insertMovement(db, { businessId, productId: product.id, outletId, type: "opname", qtyDelta: delta, unitCost: product.cost_per_unit, refType: "opname", refId: newId(), reason, date, userId: session.user_id, now: nowIso() });
      audit(db, { businessId, actorUserId: session.user_id, action: "stock.opname", entityType: "product", entityId: product.id, detail: { before: onHand, counted, delta }, ip });
      return { body: { ok: true, delta, qty_on_hand: counted } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "POST",
    "/v1/inventory/waste",
    ({ db, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const product = ownedStocked(db, businessId, v.str(body.product_id, "Bahan", { min: 1, max: 60 }));
      const outletId = resolveOutlet(db, businessId, body.outlet_id);
      const date = resolveDate(db, businessId, outletId, body.business_date);
      assertDayOpen(db, outletId, date);
      const qty = v.num(body.qty, "Jumlah terbuang", { gt: 0, max: 1_000_000 });
      const reason = v.str(body.reason, "Alasan", { min: 2, max: 200 });
      insertMovement(db, { businessId, productId: product.id, outletId, type: "waste", qtyDelta: -qty, unitCost: product.cost_per_unit, refType: "waste", refId: newId(), reason, date, userId: session.user_id, now: nowIso() });
      audit(db, { businessId, actorUserId: session.user_id, action: "stock.waste", entityType: "product", entityId: product.id, detail: { qty, reason }, ip });
      return { body: { ok: true, qty_on_hand: stockOnHand(db, businessId, product.id) } };
    },
    { roles: ["owner"] }
  );

  router.add("GET", "/v1/inventory/movements", ({ db, query, session }) => {
    const businessId = requireBusiness(session);
    const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 200);
    const rows = query.product_id
      ? db.prepare("SELECT m.*, p.name AS product_name, p.unit FROM inventory_movements m JOIN products p ON p.id = m.product_id WHERE m.business_id = ? AND m.product_id = ? ORDER BY m.created_at DESC LIMIT ?").all(businessId, query.product_id, limit)
      : db.prepare("SELECT m.*, p.name AS product_name, p.unit FROM inventory_movements m JOIN products p ON p.id = m.product_id WHERE m.business_id = ? ORDER BY m.created_at DESC LIMIT ?").all(businessId, limit);
    return { body: { movements: rows } };
  });
}
