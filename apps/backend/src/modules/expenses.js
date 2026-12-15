import { audit } from "../db.js";
import { badRequest, conflict, forbidden, notFound } from "../errors.js";
import { newId } from "../lib/crypto.js";
import { nowIso } from "../lib/dates.js";
import * as v from "../lib/validate.js";
import { assertDayOpen, resolveDate, resolveOutlet } from "../services.js";
import { requireBusiness } from "./auth.js";

function serializeExpense(row) {
  return row;
}

function ownedExpense(db, businessId, id) {
  const e = db.prepare("SELECT * FROM expenses WHERE id = ? AND business_id = ?").get(id, businessId);
  if (!e) throw notFound("Pengeluaran tidak ditemukan.");
  return e;
}

export function registerExpenseRoutes(router) {
  router.add("POST", "/v1/expenses", ({ db, body, session, ip }) => {
    const businessId = requireBusiness(session);
    const outletId = resolveOutlet(db, businessId, body.outlet_id);
    const date = resolveDate(db, businessId, outletId, body.business_date);
    assertDayOpen(db, outletId, date);
    const clientId = v.str(body.client_id, "ID klien", { optional: true, max: 80 });
    if (clientId) {
      const dup = db.prepare("SELECT * FROM expenses WHERE business_id = ? AND client_id = ?").get(businessId, clientId);
      if (dup) return { status: 200, body: { expense: serializeExpense(dup), duplicate: true } };
    }
    const amount = v.int(body.amount, "Jumlah pengeluaran", { min: 1 });
    const paidFrom = v.enumm(body.paid_from || "till", "Sumber dana", ["till", "other"]);
    const note = v.str(body.note, "Catatan", { optional: true, max: 200 });
    let categoryId = null;
    if (body.category_id) {
      const cat = db.prepare("SELECT id FROM categories WHERE id = ? AND business_id = ? AND kind = 'expense'").get(body.category_id, businessId);
      if (!cat) throw badRequest("Kategori pengeluaran tidak ditemukan.");
      categoryId = cat.id;
    }
    const id = newId();
    db.prepare(
      "INSERT INTO expenses (id, business_id, outlet_id, category_id, amount, business_date, paid_from, note, status, client_id, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'recorded', ?, ?, ?)"
    ).run(id, businessId, outletId, categoryId, amount, date, paidFrom, note, clientId || null, session.user_id, nowIso());
    audit(db, { businessId, actorUserId: session.user_id, action: "expense.create", entityType: "expense", entityId: id, detail: { amount, paid_from: paidFrom, category_id: categoryId }, ip });
    return { status: 201, body: { expense: serializeExpense(ownedExpense(db, businessId, id)) } };
  });

  router.add("GET", "/v1/expenses", ({ db, query, session }) => {
    const businessId = requireBusiness(session);
    const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 200);
    const rows = db
      .prepare(
        `SELECT e.id, e.amount, e.business_date, e.paid_from, e.note, e.status, e.category_id, c.name AS category_name, e.created_by, e.created_at
         FROM expenses e LEFT JOIN categories c ON c.id = e.category_id
         WHERE e.business_id = ? ORDER BY e.created_at DESC LIMIT ?`
      )
      .all(businessId, limit);
    return { body: { expenses: rows } };
  });

  router.add(
    "POST",
    "/v1/expenses/:id/void",
    ({ db, params, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const exp = ownedExpense(db, businessId, params.id);
      if (exp.status === "voided") throw conflict("Pengeluaran ini sudah dibatalkan.");
      v.str(body.reason, "Alasan pembatalan", { min: 3, max: 200 });
      assertDayOpen(db, exp.outlet_id, exp.business_date);
      if (exp.business_date !== resolveDate(db, businessId, exp.outlet_id, null)) throw forbidden("Pengeluaran hanya bisa dibatalkan pada hari yang sama.");
      db.prepare("UPDATE expenses SET status = 'voided' WHERE id = ? AND business_id = ?").run(exp.id, businessId);
      audit(db, { businessId, actorUserId: session.user_id, action: "expense.void", entityType: "expense", entityId: exp.id, detail: { reason: body.reason, amount: exp.amount }, ip });
      return { body: { expense: serializeExpense(ownedExpense(db, businessId, exp.id)) } };
    },
    { roles: ["owner"] }
  );
}
