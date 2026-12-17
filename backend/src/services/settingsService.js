// User profile, user preferences (theme, language, formats), and session management.
// Preferences are per user. One user's settings never change another user's account.
import { audit } from "../db.js";
import { badRequest, conflict, notFound } from "../errors.js";
import { nowIso } from "../lib/dates.js";
import * as v from "../lib/validate.js";
import * as repo from "../repositories/settingsRepository.js";

export const THEMES = ["light", "dark", "system"];
export const LANGUAGES = ["id", "en"];
export const DATE_FORMATS = ["DD MMM YYYY", "DD/MM/YYYY", "YYYY-MM-DD"];
export const NUMBER_FORMATS = ["id-ID", "en-US"];
export const DEFAULT_PERIODS = ["day", "week", "month", "quarter", "year"];
export const AVATARS = ["brand", "amber", "blue", "rose", "violet", "slate"];
// Only IDR is supported. Changing the currency display never converts stored amounts.
export const CURRENCIES = ["IDR"];

export const DEFAULT_PREFERENCES = {
  theme: "system",
  language: "id",
  date_format: "DD MMM YYYY",
  number_format: "id-ID",
  default_period: "month",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanEmail(value) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw badRequest("Email harus berupa teks.");
  const email = value.trim().toLowerCase();
  if (email === "") return null;
  if (email.length > 254 || !EMAIL_RE.test(email)) throw badRequest("Format email tidak valid. Contoh: nama@usaha.id.");
  return email;
}

export function preferencesForUser(db, userId) {
  const row = repo.findPreferences(db, userId);
  if (!row) return { ...DEFAULT_PREFERENCES, updated_at: null };
  return {
    theme: row.theme,
    language: row.language,
    date_format: row.date_format,
    number_format: row.number_format,
    default_period: row.default_period,
    updated_at: row.updated_at,
  };
}

function ensurePreferences(db, userId) {
  const existing = repo.findPreferences(db, userId);
  if (!existing) repo.insertDefaultPreferences(db, userId, nowIso());
  return preferencesForUser(db, userId);
}

function businessPublic(b) {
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

export function getProfile(db, session, business) {
  const user = repo.findUserById(db, session.user_id);
  if (!user) throw notFound("Akun tidak ditemukan.");
  const membership = repo.findMembership(db, user.id, session.business_id);
  return {
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email || null,
      avatar: user.avatar || "brand",
      created_at: user.created_at,
      last_login_at: user.last_login_at || null,
      updated_at: user.updated_at || null,
      google_linked: Boolean(user.google_sub),
      google_email: user.google_email || null,
    },
    account: {
      role: membership ? membership.role : session.role || null,
      business_id: session.business_id || null,
      member_since: membership ? membership.member_since : null,
      active_sessions: repo.countActiveSessions(db, user.id, nowIso()),
    },
    business: businessPublic(membership || business),
  };
}

export function updateProfile(db, session, body, { business = null, ip = null } = {}) {
  const user = repo.findUserById(db, session.user_id);
  if (!user) throw notFound("Akun tidak ditemukan.");
  const has = (k) => body[k] !== undefined;
  if (!has("name") && !has("email") && !has("avatar")) throw badRequest("Tidak ada perubahan untuk disimpan.");
  const name = has("name") ? v.str(body.name, "Nama", { min: 2, max: 80 }) : user.name;
  const email = has("email") ? cleanEmail(body.email) : user.email || null;
  const avatar = has("avatar") ? v.enumm(body.avatar, "Avatar", AVATARS) : user.avatar || "brand";
  if (email) {
    const taken = db.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(email, user.id);
    if (taken) throw conflict("Email itu sudah dipakai akun lain.");
  }
  repo.updateUserProfile(db, user.id, { name, email, avatar }, nowIso());
  if (session.business_id) {
    audit(db, {
      businessId: session.business_id,
      actorUserId: user.id,
      action: "profile.update",
      entityType: "user",
      entityId: user.id,
      detail: {
        before: { name: user.name, email: user.email || null, avatar: user.avatar || "brand" },
        after: { name, email, avatar },
      },
      ip,
    });
  }
  return getProfile(db, session, business);
}

export function getSettings(db, session, business) {
  const preferences = ensurePreferences(db, session.user_id);
  return {
    preferences,
    defaults: { ...DEFAULT_PREFERENCES },
    options: {
      themes: THEMES,
      languages: LANGUAGES,
      date_formats: DATE_FORMATS,
      number_formats: NUMBER_FORMATS,
      default_periods: DEFAULT_PERIODS,
      avatars: AVATARS,
      currencies: CURRENCIES,
    },
    business: businessPublic(business),
    updated_at: preferences.updated_at,
  };
}

const PREF_RULES = {
  theme: (val) => v.enumm(val, "Tema", THEMES),
  language: (val) => v.enumm(val, "Bahasa", LANGUAGES),
  date_format: (val) => v.enumm(val, "Format tanggal", DATE_FORMATS),
  number_format: (val) => v.enumm(val, "Format angka", NUMBER_FORMATS),
  default_period: (val) => v.enumm(val, "Periode laporan bawaan", DEFAULT_PERIODS),
};

export function updatePreferences(db, session, body, { business = null, ip = null } = {}) {
  const keys = Object.keys(body || {});
  const allowed = Object.keys(PREF_RULES);
  const unknown = keys.filter((k) => !allowed.includes(k));
  if (unknown.length) throw badRequest(`Pengaturan tidak dikenal: ${unknown.join(", ")}.`);
  const changes = keys.filter((k) => body[k] !== undefined);
  if (changes.length === 0) throw badRequest("Tidak ada perubahan untuk disimpan.");
  const current = ensurePreferences(db, session.user_id);
  const next = { ...current };
  for (const key of changes) next[key] = PREF_RULES[key](body[key]);
  repo.savePreferences(db, session.user_id, next, nowIso());
  if (session.business_id) {
    audit(db, {
      businessId: session.business_id,
      actorUserId: session.user_id,
      action: "settings.update",
      entityType: "user_settings",
      entityId: session.user_id,
      detail: { before: { ...current, updated_at: undefined }, after: changes.reduce((o, k) => ({ ...o, [k]: next[k] }), {}) },
      ip,
    });
  }
  return getSettings(db, session, business);
}

export function listSessions(db, session) {
  const now = nowIso();
  return {
    sessions: repo.listUserSessions(db, session.user_id).map((s) => ({
      id: s.id,
      created_at: s.created_at,
      expires_at: s.expires_at,
      revoked_at: s.revoked_at || null,
      current: s.id === session.id,
      active: !s.revoked_at && s.expires_at > now,
    })),
  };
}

export function revokeOtherSessions(db, session, { business = null, ip = null } = {}) {
  const revoked = repo.revokeOtherSessions(db, session.user_id, session.id, nowIso());
  if (session.business_id) {
    audit(db, { businessId: session.business_id, actorUserId: session.user_id, action: "session.revoke_others", entityType: "user", entityId: session.user_id, detail: { revoked }, ip });
  }
  return { revoked };
}

export { businessPublic };
