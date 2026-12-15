import { badRequest, forbidden, notFound } from "./errors.js";
import { newId } from "./lib/crypto.js";
import { dateStr } from "./lib/validate.js";
import { businessDate, addDays, nowIso } from "./lib/dates.js";

export function getBusiness(db, businessId) {
  const b = db.prepare("SELECT * FROM businesses WHERE id = ?").get(businessId);
  if (!b) throw notFound("Usaha tidak ditemukan.");
  return b;
}

export function defaultOutlet(db, businessId) {
  const o = db.prepare("SELECT * FROM outlets WHERE business_id = ? AND active = 1 ORDER BY created_at LIMIT 1").get(businessId);
  if (!o) throw notFound("Outlet tidak ditemukan.");
  return o;
}

export function resolveOutlet(db, businessId, outletId) {
  if (!outletId) return defaultOutlet(db, businessId).id;
  const o = db.prepare("SELECT id FROM outlets WHERE id = ? AND business_id = ? AND active = 1").get(outletId, businessId);
  if (!o) throw notFound("Outlet tidak ditemukan.");
  return o.id;
}

export function resolveDate(db, businessId, outletId, value) {
  if (value !== undefined && value !== null && value !== "") return dateStr(value, "Tanggal");
  const b = getBusiness(db, businessId);
  const out = db.prepare("SELECT id FROM outlets WHERE id = ?").get(outletId);
  return businessDate(new Date(), b.timezone, b.day_start_hour);
}

export function assertDayOpen(db, outletId, date) {
  const c = db.prepare("SELECT id FROM daily_closings WHERE outlet_id = ? AND business_date = ?").get(outletId, date);
  if (c) throw forbidden(`Hari ${date} sudah ditutup. Buka kembali atau pakai tanggal lain.`);
}

export function rangeFromQuery(query, { defaultDays = 0 } = {}) {
  const to = query.to ? dateStr(query.to, "Tanggal akhir") : businessDate();
  const from = query.from ? dateStr(query.from, "Tanggal awal") : addDays(to, -defaultDays);
  if (from > to) throw badRequest("Tanggal awal tidak boleh setelah tanggal akhir.");
  const days = Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000) + 1;
  if (days > 366) throw badRequest("Rentang laporan maksimal 366 hari.");
  return { from, to };
}

export { newId, nowIso };
