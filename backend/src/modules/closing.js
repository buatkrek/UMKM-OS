import { audit } from "../db.js";
import { conflict, unprocessable } from "../errors.js";
import { newId } from "../lib/crypto.js";
import { nowIso } from "../lib/dates.js";
import * as v from "../lib/validate.js";
import { getBusiness, resolveDate, resolveOutlet } from "../services.js";
import { requireBusiness } from "./auth.js";

function cashPosition(db, businessId, outletId, date, openingOverride = null) {
  const prev = db
    .prepare("SELECT counted_cash FROM daily_closings WHERE outlet_id = ? AND business_date < ? ORDER BY business_date DESC LIMIT 1")
    .get(outletId, date);
  const opening = openingOverride !== null ? openingOverride : prev ? prev.counted_cash : 0;
  const sales = db
    .prepare("SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS n FROM transactions WHERE business_id = ? AND outlet_id = ? AND business_date = ? AND status = 'completed' AND is_paid = 1 AND payment_method = 'cash'")
    .get(businessId, outletId, date);
  const expenses = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE business_id = ? AND outlet_id = ? AND business_date = ? AND status = 'recorded' AND paid_from = 'till'")
    .get(businessId, outletId, date);
  return { opening_cash: opening, cash_sales: Number(sales.total), cash_sales_count: Number(sales.n), cash_expenses: Number(expenses.total), expected_cash: opening + Number(sales.total) - Number(expenses.total) };
}

export function registerClosingRoutes(router) {
  router.add("GET", "/v1/closings/preview", ({ db, query, session }) => {
    const businessId = requireBusiness(session);
    const outletId = resolveOutlet(db, businessId, query.outlet_id);
    const date = resolveDate(db, businessId, outletId, query.date);
    const business = getBusiness(db, businessId);
    const existing = db.prepare("SELECT * FROM daily_closings WHERE outlet_id = ? AND business_date = ?").get(outletId, date);
    const openingOverride = query.opening_cash !== undefined && query.opening_cash !== "" ? v.int(query.opening_cash, "Kas awal", { min: 0 }) : null;
    return {
      body: {
        business_date: date,
        already_closed: Boolean(existing),
        closing: existing || null,
        ...cashPosition(db, businessId, outletId, date, openingOverride),
        cash_tolerance: business.cash_tolerance,
      },
    };
  });

  router.add("POST", "/v1/closings", ({ db, body, session, ip }) => {
    const businessId = requireBusiness(session);
    const outletId = resolveOutlet(db, businessId, body.outlet_id);
    const date = resolveDate(db, businessId, outletId, body.business_date);
    const existing = db.prepare("SELECT id FROM daily_closings WHERE outlet_id = ? AND business_date = ?").get(outletId, date);
    if (existing) throw conflict(`Hari ${date} sudah ditutup.`);
    const openingOverride = body.opening_cash !== undefined && body.opening_cash !== null ? v.int(body.opening_cash, "Kas awal", { min: 0 }) : null;
    const counted = v.int(body.counted_cash, "Uang di laci", { min: 0 });
    const note = v.str(body.note, "Catatan selisih", { optional: true, max: 300 });
    const business = getBusiness(db, businessId);
    const pos = cashPosition(db, businessId, outletId, date, openingOverride);
    const difference = counted - pos.expected_cash;
    if (difference !== 0 && !note) throw unprocessable(`Uang di laci berbeda Rp ${Math.abs(difference).toLocaleString("id-ID")} dari perkiraan. Tulis catatan singkat.`);
    const id = newId();
    db.prepare(
      "INSERT INTO daily_closings (id, business_id, outlet_id, business_date, opening_cash, expected_cash, counted_cash, difference, note, closed_by, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(id, businessId, outletId, date, pos.opening_cash, pos.expected_cash, counted, difference, note, session.user_id, nowIso());
    audit(db, { businessId, actorUserId: session.user_id, action: "closing.create", entityType: "daily_closing", entityId: id, detail: { date, expected_cash: pos.expected_cash, counted_cash: counted, difference }, ip });
    return {
      status: 201,
      body: {
        closing: {
          id, business_date: date, opening_cash: pos.opening_cash, expected_cash: pos.expected_cash, counted_cash: counted, difference,
          note, closed_by: session.user_id, within_tolerance: Math.abs(difference) <= business.cash_tolerance,
        },
        cash_tolerance: business.cash_tolerance,
      },
    };
  });

  router.add("GET", "/v1/closings", ({ db, query, session }) => {
    const businessId = requireBusiness(session);
    const limit = Math.min(Math.max(Number(query.limit) || 30, 1), 100);
    const rows = db
      .prepare("SELECT dc.*, u.name AS closed_by_name FROM daily_closings dc LEFT JOIN users u ON u.id = dc.closed_by WHERE dc.business_id = ? ORDER BY dc.business_date DESC LIMIT ?")
      .all(businessId, limit);
    return { body: { closings: rows } };
  });
}
