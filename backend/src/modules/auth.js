import { audit } from "../db.js";
import { badRequest, conflict, forbidden, notFound, unauthorized } from "../errors.js";
import { hashPin, verifyPin, newToken, hashToken, newId } from "../lib/crypto.js";
import { businessDate, isValidTimezone, nowIso } from "../lib/dates.js";
import * as v from "../lib/validate.js";
import { getBusiness } from "../services.js";
import { preferencesForUser } from "../services/settingsService.js";

const DEFAULT_PRODUCT_CATEGORIES = ["Makanan", "Minuman"];
const DEFAULT_EXPENSE_CATEGORIES = ["Bahan Baku", "Gaji", "Listrik & Air", "Sewa", "Lainnya"];

export function requireBusiness(session) {
  if (!session.business_id) throw forbidden("Buat profil usaha terlebih dahulu.");
  return session.business_id;
}

export function createSession(db, userId, businessId, role, ttlHours) {
  const token = newToken();
  const expires = new Date(Date.now() + ttlHours * 3600 * 1000).toISOString();
  db.prepare("INSERT INTO sessions (id, user_id, business_id, role, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    newId(),
    userId,
    businessId,
    role,
    hashToken(token),
    expires,
    nowIso()
  );
  return { token, expires_at: expires };
}

function pinOk(pin) {
  const s = v.str(pin, "PIN", { min: 4, max: 6 });
  if (!/^\d{4,6}$/.test(s)) throw badRequest("PIN harus 4-6 angka.");
  return s;
}

export function userPublic(u) {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email || null,
    avatar: u.avatar || "brand",
    google_linked: Boolean(u.google_sub),
    google_email: u.google_email || null,
  };
}

export function businessPublic(b) {
  if (!b) return null;
  return {
    id: b.id,
    name: b.name,
    sector: b.sector,
    address: b.address,
    phone: b.phone,
    timezone: b.timezone,
    day_start_hour: b.day_start_hour,
    cash_tolerance: b.cash_tolerance,
    currency: b.currency || "IDR",
    is_demo: Boolean(b.is_demo),
  };
}

export function registerAuthRoutes(router, { sessionTtlHours }) {
  router.add(
    "POST",
    "/v1/auth/register",
    ({ db, body }) => {
      const name = v.str(body.name, "Nama", { min: 2, max: 80 });
      const phone = v.phone(body.phone);
      const pin = pinOk(body.pin);
      const existing = db.prepare("SELECT id FROM users WHERE phone = ?").get(phone);
      if (existing) throw conflict("Nomor HP sudah terdaftar. Silakan masuk.");
      const id = newId();
      db.prepare("INSERT INTO users (id, phone, name, pin_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(id, phone, name, hashPin(pin), nowIso());
      return { status: 201, body: { user: { id, name, phone } } };
    },
    { auth: false, rateLimit: { limit: 10, windowMs: 10 * 60 * 1000 } }
  );

  router.add(
    "POST",
    "/v1/auth/login",
    ({ db, body, ip }) => {
      const phone = v.phone(body.phone);
      const pin = pinOk(body.pin);
      const user = db.prepare("SELECT * FROM users WHERE phone = ?").get(phone);
      if (!user || user.status !== "active" || !verifyPin(pin, user.pin_hash)) throw unauthorized("Nomor HP atau PIN salah.");
      const member = db.prepare("SELECT business_id, role FROM business_members WHERE user_id = ? ORDER BY created_at LIMIT 1").get(user.id);
      const session = createSession(db, user.id, member ? member.business_id : null, member ? member.role : null, sessionTtlHours);
      db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(nowIso(), user.id);
      if (member) audit(db, { businessId: member.business_id, actorUserId: user.id, action: "login", entityType: "user", entityId: user.id, ip });
      return { body: { token: session.token, expires_at: session.expires_at, user: userPublic(user), business_id: member ? member.business_id : null, role: member ? member.role : null } };
    },
    { auth: false, rateLimit: { limit: 15, windowMs: 5 * 60 * 1000 } }
  );

  // PIN change keeps the account usable without an SMS provider. Old PIN is required.
  router.add("POST", "/v1/auth/change-pin", ({ db, body, session }) => {
    const oldPin = pinOk(body.old_pin);
    const newPin = pinOk(body.new_pin);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(session.user_id);
    if (!verifyPin(oldPin, user.pin_hash)) throw unauthorized("PIN lama salah.");
    db.prepare("UPDATE users SET pin_hash = ?, updated_at = ? WHERE id = ?").run(hashPin(newPin), nowIso(), user.id);
    const revoked = db.prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL").run(nowIso(), user.id, session.id);
    if (session.business_id) audit(db, { businessId: session.business_id, actorUserId: session.user_id, action: "auth.change_pin", entityType: "user", entityId: user.id, detail: { revoked_other_sessions: Number(revoked.changes) } });
    return { body: { ok: true, revoked_other_sessions: Number(revoked.changes) } };
  });

  router.add("POST", "/v1/auth/logout", ({ db, session }) => {
    db.prepare("UPDATE sessions SET revoked_at = ? WHERE id = ?").run(nowIso(), session.id);
    if (session.business_id) audit(db, { businessId: session.business_id, actorUserId: session.user_id, action: "logout", entityType: "user", entityId: session.user_id });
    return { body: { ok: true } };
  });

  router.add("GET", "/v1/auth/me", ({ db, session }) => {
    const user = db.prepare("SELECT id, name, phone, email, avatar, google_sub, google_email FROM users WHERE id = ?").get(session.user_id);
    const business = session.business_id ? businessPublic(getBusiness(db, session.business_id)) : null;
    return {
      body: {
        user: userPublic(user),
        business,
        role: session.role,
        today: business ? businessDate(new Date(), business.timezone, business.day_start_hour) : businessDate(),
        preferences: preferencesForUser(db, session.user_id),
      },
    };
  });

  // Onboarding: create business, owner membership, default outlet and default categories.
  router.add("POST", "/v1/businesses", ({ db, body, session, ip }) => {
    if (session.business_id && session.role === "owner") throw conflict("Akun ini sudah punya usaha.");
    const name = v.str(body.name, "Nama usaha", { min: 2, max: 100 });
    const sector = v.str(body.sector || "kuliner", "Bidang usaha", { max: 40 });
    const address = v.str(body.address, "Alamat", { optional: true, max: 200 });
    const phone = v.str(body.phone, "Nomor usaha", { optional: true, max: 20 });
    const tzKey = v.enumm(body.timezone || "WIB", "Zona waktu", ["WIB", "WITA", "WIT"]);
    const TZ = { WIB: "Asia/Jakarta", WITA: "Asia/Makassar", WIT: "Asia/Jayapura" };
    const timezone = TZ[tzKey];
    const dayStart = v.int(body.day_start_hour ?? 0, "Jam mulai hari", { min: 0, max: 12 });
    const now = nowIso();
    const businessId = newId();
    const outletId = newId();
    db.exec("BEGIN");
    try {
      db.prepare("INSERT INTO businesses (id, name, sector, timezone, address, phone, day_start_hour, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
        businessId, name, sector, timezone, address, phone, dayStart, now, now
      );
      db.prepare("INSERT INTO outlets (id, business_id, name, created_at) VALUES (?, ?, ?, ?)").run(outletId, businessId, "Outlet Utama", now);
      db.prepare("INSERT INTO business_members (id, business_id, user_id, role, created_at) VALUES (?, ?, ?, 'owner', ?)").run(newId(), businessId, session.user_id, now);
      for (const c of DEFAULT_PRODUCT_CATEGORIES) db.prepare("INSERT INTO categories (id, business_id, name, kind, created_at) VALUES (?, ?, ?, 'product', ?)").run(newId(), businessId, c, now);
      for (const c of DEFAULT_EXPENSE_CATEGORIES) db.prepare("INSERT INTO categories (id, business_id, name, kind, created_at) VALUES (?, ?, ?, 'expense', ?)").run(newId(), businessId, c, now);
      db.prepare("UPDATE sessions SET business_id = ?, role = 'owner' WHERE id = ?").run(businessId, session.id);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
    audit(db, { businessId, actorUserId: session.user_id, action: "business.create", entityType: "business", entityId: businessId, detail: { name }, ip });
    return { status: 201, body: { business: businessPublic(getBusiness(db, businessId)) } };
  });

  router.add(
    "PATCH",
    "/v1/business",
    ({ db, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const b = getBusiness(db, businessId);
      const next = {
        name: body.name !== undefined ? v.str(body.name, "Nama usaha", { min: 2, max: 100 }) : b.name,
        address: body.address !== undefined ? v.str(body.address, "Alamat", { optional: true, max: 200 }) : b.address,
        phone: body.phone !== undefined ? v.str(body.phone, "Nomor usaha", { optional: true, max: 20 }) : b.phone,
        timezone: body.timezone !== undefined ? { WIB: "Asia/Jakarta", WITA: "Asia/Makassar", WIT: "Asia/Jayapura" }[v.enumm(body.timezone, "Zona waktu", ["WIB", "WITA", "WIT"])] : b.timezone,
        day_start_hour: body.day_start_hour !== undefined ? v.int(body.day_start_hour, "Jam mulai hari", { min: 0, max: 12 }) : b.day_start_hour,
        cash_tolerance: body.cash_tolerance !== undefined ? v.int(body.cash_tolerance, "Toleransi kas", { min: 0, max: 1_000_000 }) : b.cash_tolerance,
        // Only IDR is supported. Changing currency display never converts stored amounts.
        currency: body.currency !== undefined ? v.enumm(body.currency, "Mata uang", ["IDR"]) : b.currency || "IDR",
      };
      if (!isValidTimezone(next.timezone)) throw badRequest("Zona waktu tidak valid.");
      if (next.currency !== "IDR") throw badRequest("Hanya mata uang IDR yang didukung. Nilai transaksi tersimpan tidak dikonversi.");
      db.prepare("UPDATE businesses SET name = ?, address = ?, phone = ?, timezone = ?, day_start_hour = ?, cash_tolerance = ?, currency = ?, updated_at = ? WHERE id = ?").run(
        next.name, next.address, next.phone, next.timezone, next.day_start_hour, next.cash_tolerance, next.currency, nowIso(), businessId
      );
      audit(db, { businessId, actorUserId: session.user_id, action: "business.update", entityType: "business", entityId: businessId, detail: { before: b, after: next }, ip });
      return { body: { business: businessPublic(getBusiness(db, businessId)) } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "GET",
    "/v1/business/members",
    ({ db, session }) => {
      const businessId = requireBusiness(session);
      const rows = db
        .prepare("SELECT m.id, m.role, m.created_at, u.id AS user_id, u.name, u.phone FROM business_members m JOIN users u ON u.id = m.user_id WHERE m.business_id = ? ORDER BY m.created_at")
        .all(businessId);
      return { body: { members: rows } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "POST",
    "/v1/business/members",
    ({ db, body, session, ip }) => {
      const businessId = requireBusiness(session);
      const name = v.str(body.name, "Nama staf", { min: 2, max: 80 });
      const phone = v.phone(body.phone);
      const pin = pinOk(body.pin);
      const role = v.enumm(body.role || "cashier", "Peran", ["cashier"]);
      let user = db.prepare("SELECT * FROM users WHERE phone = ?").get(phone);
      if (user) {
        const already = db.prepare("SELECT id FROM business_members WHERE business_id = ? AND user_id = ?").get(businessId, user.id);
        if (already) throw conflict("Nomor HP ini sudah menjadi anggota usaha.");
        if (!verifyPin(pin, user.pin_hash)) throw conflict("Nomor HP sudah terdaftar dengan PIN lain. Minta staf memakai akunnya.");
      } else {
        user = { id: newId() };
        db.prepare("INSERT INTO users (id, phone, name, pin_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(user.id, phone, name, hashPin(pin), nowIso());
      }
      const id = newId();
      db.prepare("INSERT INTO business_members (id, business_id, user_id, role, created_at) VALUES (?, ?, ?, ?, ?)").run(id, businessId, user.id, role, nowIso());
      // Single-business accounts: staff sessions follow the membership.
      db.prepare("UPDATE sessions SET business_id = ?, role = ? WHERE user_id = ?").run(businessId, role, user.id);
      audit(db, { businessId, actorUserId: session.user_id, action: "member.add", entityType: "business_member", entityId: id, detail: { phone, role }, ip });
      return { status: 201, body: { member: { id, user_id: user.id, name, phone, role } } };
    },
    { roles: ["owner"] }
  );

  router.add("GET", "/v1/outlets", ({ db, session }) => {
    const businessId = requireBusiness(session);
    return { body: { outlets: db.prepare("SELECT id, name, active FROM outlets WHERE business_id = ? ORDER BY created_at").all(businessId) } };
  });
}
