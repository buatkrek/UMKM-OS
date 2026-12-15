import { audit, tx } from "../db.js";
import { badRequest, conflict, forbidden, notFound, unprocessable } from "../errors.js";
import { newId } from "../lib/crypto.js";
import { nowIso } from "../lib/dates.js";
import { lineTotal, saleTotals } from "../lib/hpp.js";
import * as v from "../lib/validate.js";
import { assertDayOpen, resolveDate, resolveOutlet } from "../services.js";
import { requireBusiness } from "./auth.js";
import { computeProductHpp, loadRecipe } from "./catalog.js";

const PAYMENT_METHODS = ["cash", "qris", "transfer", "other", "unpaid"];

export function serializeTransaction(db, txRow) {
  const items = db
    .prepare("SELECT id, product_id, name_snapshot, qty, unit_price_snapshot, hpp_snapshot, line_total FROM transaction_items WHERE transaction_id = ?")
    .all(txRow.id)
    .map((it) => ({ ...it, qty: Number(it.qty), gross_profit: it.line_total - Math.round(it.hpp_snapshot * Number(it.qty)) }));
  return { ...txRow, is_paid: Boolean(txRow.is_paid), items };
}

function ownedTransaction(db, businessId, id) {
  const t = db.prepare("SELECT * FROM transactions WHERE id = ? AND business_id = ?").get(id, businessId);
  if (!t) throw notFound("Transaksi tidak ditemukan.");
  return t;
}

function nextReceiptNo(db, businessId, date) {
  const prefix = `TRX-${date.replaceAll("-", "")}-`;
  const last = db.prepare("SELECT receipt_no FROM transactions WHERE business_id = ? AND receipt_no LIKE ? ORDER BY receipt_no DESC LIMIT 1").get(businessId, `${prefix}%`);
  const n = last ? Number(last.receipt_no.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(n).padStart(4, "0")}`;
}

export function registerSalesRoutes(router) {
  router.add("POST", "/v1/sales", ({ db, body, session, ip }) => {
    const businessId = requireBusiness(session);
    const outletId = resolveOutlet(db, businessId, body.outlet_id);
    const date = resolveDate(db, businessId, outletId, body.business_date);
    assertDayOpen(db, outletId, date);
    const clientId = v.str(body.client_id, "ID klien", { optional: true, max: 80 });
    if (clientId) {
      const dup = db.prepare("SELECT * FROM transactions WHERE business_id = ? AND client_id = ?").get(businessId, clientId);
      if (dup) return { status: 200, body: { transaction: serializeTransaction(db, dup), duplicate: true } };
    }
    if (!Array.isArray(body.items) || body.items.length === 0) throw unprocessable("Penjualan harus berisi minimal satu produk.");
    if (body.items.length > 100) throw badRequest("Terlalu banyak item dalam satu transaksi.");
    const paymentMethod = v.enumm(body.payment_method || "cash", "Metode bayar", PAYMENT_METHODS);
    const discountTotal = v.int(body.discount_total ?? 0, "Diskon", { min: 0 });

    const lines = [];
    for (const raw of body.items) {
      const productId = v.str(raw.product_id, "Produk", { min: 1, max: 60 });
      const qty = v.num(raw.qty, "Jumlah", { gt: 0, max: 100000 });
      const product = db.prepare("SELECT * FROM products WHERE id = ? AND business_id = ?").get(productId, businessId);
      if (!product) throw badRequest("Produk tidak ditemukan di usaha ini.");
      if (product.kind !== "product") throw unprocessable(`${product.name} adalah bahan baku dan tidak bisa dijual langsung.`);
      if (!product.active) throw unprocessable(`${product.name} sudah diarsipkan.`);
      const { hpp } = computeProductHpp(db, businessId, product);
      lines.push({ product, qty, unitPrice: product.price, hpp, lineTotal: lineTotal(product.price, qty) });
    }
    const totals = saleTotals({ items: lines.map((l) => ({ qty: l.qty, unitPrice: l.unitPrice })), discountTotal });

    let amountPaid;
    let change = 0;
    let isPaid = 1;
    if (paymentMethod === "unpaid") {
      isPaid = 0;
      amountPaid = 0;
    } else if (paymentMethod === "cash") {
      amountPaid = v.int(body.amount_paid, "Uang diterima", { min: 0 });
      if (amountPaid < totals.total) throw unprocessable("Uang diterima kurang dari total belanja.");
      change = amountPaid - totals.total;
    } else {
      amountPaid = totals.total;
    }

    const note = v.str(body.note, "Catatan", { optional: true, max: 200 });
    const transactionId = newId();
    const now = nowIso();
    let receiptNo;
    tx(db, () => {
      receiptNo = nextReceiptNo(db, businessId, date);
      db.prepare(
        `INSERT INTO transactions (id, business_id, outlet_id, receipt_no, business_date, created_by, subtotal, discount_total, total, payment_method, amount_paid, change, is_paid, status, note, client_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?)`
      ).run(transactionId, businessId, outletId, receiptNo, date, session.user_id, totals.subtotal, totals.discountTotal, totals.total, paymentMethod, amountPaid, change, isPaid, note, clientId || null, now);

      // Aggregated stock usage per tracked product or ingredient.
      const usage = new Map();
      for (const line of lines) {
        const itemId = newId();
        db.prepare("INSERT INTO transaction_items (id, transaction_id, product_id, name_snapshot, qty, unit_price_snapshot, hpp_snapshot, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
          itemId, transactionId, line.product.id, line.product.name, line.qty, line.unitPrice, line.hpp, line.lineTotal
        );
        const recipe = line.product.hpp_mode === "recipe" ? loadRecipe(db, businessId, line.product.id) : null;
        if (recipe && recipe.items.length > 0) {
          for (const it of recipe.items) {
            const used = (line.qty * it.qty) / recipe.yield_qty;
            usage.set(it.ingredient_id, (usage.get(it.ingredient_id) || 0) + used);
          }
        } else if (line.product.track_stock) {
          usage.set(line.product.id, (usage.get(line.product.id) || 0) + line.qty);
        }
      }
      for (const [productId, qty] of usage) {
        const prod = db.prepare("SELECT cost_per_unit FROM products WHERE id = ?").get(productId);
        db.prepare(
          "INSERT INTO inventory_movements (id, business_id, product_id, outlet_id, type, qty_delta, unit_cost, ref_type, ref_id, business_date, created_by, created_at) VALUES (?, ?, ?, ?, 'sale', ?, ?, 'transaction', ?, ?, ?, ?)"
        ).run(newId(), businessId, productId, outletId, -Math.round(qty * 1e6) / 1e6, prod ? prod.cost_per_unit : 0, transactionId, date, session.user_id, now);
      }
      audit(db, { businessId, actorUserId: session.user_id, action: "sale.create", entityType: "transaction", entityId: transactionId, detail: { receipt_no: receiptNo, total: totals.total, payment_method: paymentMethod }, ip });
    });
    return { status: 201, body: { transaction: serializeTransaction(db, ownedTransaction(db, businessId, transactionId)) } };
  });

  router.add("GET", "/v1/sales", ({ db, query, session }) => {
    const businessId = requireBusiness(session);
    const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 200);
    const date = v.dateStr(query.date, "Tanggal", { optional: true });
    const rows = date
      ? db.prepare("SELECT * FROM transactions WHERE business_id = ? AND business_date = ? ORDER BY created_at DESC LIMIT ?").all(businessId, date, limit)
      : db.prepare("SELECT * FROM transactions WHERE business_id = ? ORDER BY created_at DESC LIMIT ?").all(businessId, limit);
    return { body: { transactions: rows.map((t) => serializeTransaction(db, t)) } };
  });

  router.add("GET", "/v1/sales/:id", ({ db, params, session }) => {
    const businessId = requireBusiness(session);
    return { body: { transaction: serializeTransaction(db, ownedTransaction(db, businessId, params.id)) } };
  });

  router.add(
    "POST",
    "/v1/sales/:id/void",
    ({ db, params, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const original = ownedTransaction(db, businessId, params.id);
      if (original.status === "voided") throw conflict("Transaksi ini sudah dibatalkan.");
      const reason = v.str(body.reason, "Alasan pembatalan", { min: 3, max: 200 });
      assertDayOpen(db, original.outlet_id, original.business_date);
      const business = db.prepare("SELECT timezone, day_start_hour FROM businesses WHERE id = ?").get(businessId);
      const today = resolveDate(db, businessId, original.outlet_id, null);
      if (original.business_date !== today) throw forbidden("Transaksi hanya bisa dibatalkan pada hari yang sama.");
      const now = nowIso();
      tx(db, () => {
        db.prepare("UPDATE transactions SET status = 'voided' WHERE id = ? AND business_id = ?").run(original.id, businessId);
        const movements = db.prepare("SELECT product_id, qty_delta, unit_cost FROM inventory_movements WHERE business_id = ? AND ref_type = 'transaction' AND ref_id = ? AND type = 'sale'").all(businessId, original.id);
        for (const m of movements) {
          db.prepare(
            "INSERT INTO inventory_movements (id, business_id, product_id, outlet_id, type, qty_delta, unit_cost, ref_type, ref_id, reason, business_date, created_by, created_at) VALUES (?, ?, ?, ?, 'sale_reversal', ?, ?, 'void', ?, ?, ?, ?, ?)"
          ).run(newId(), businessId, m.product_id, original.outlet_id, -Number(m.qty_delta), m.unit_cost, original.id, reason, original.business_date, session.user_id, now);
        }
        audit(db, { businessId, actorUserId: session.user_id, action: "sale.void", entityType: "transaction", entityId: original.id, detail: { reason, total: original.total }, ip });
      });
      return { body: { transaction: serializeTransaction(db, ownedTransaction(db, businessId, original.id)) } };
    },
    { roles: ["owner"] }
  );
}
