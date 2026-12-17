// Google Sign-In / Sign-Up (OAuth 2.0 Authorization Code + OpenID Connect).
// Flow:
//   1. Browser goes to GET /v1/auth/google/start (or the SPA calls POST /v1/auth/google/link/start
//      while signed in). The backend stores a one-time state, sets an HttpOnly SameSite=Lax
//      state cookie, and redirects to Google.
//   2. Google redirects back to GET /v1/auth/google/callback. The backend checks the state cookie
//      against the database row, exchanges the code on the server (client secret stays here),
//      verifies the ID token (signature, issuer, audience, expiry), then:
//        - login: finds the user by google_sub; new Google users get a new account (no business
//          yet). An existing account with the same email is NOT merged automatically.
//        - link: attaches google_sub to the signed-in account from the state row.
//      Then it redirects to the SPA with a short-lived one-time code (never the session token).
//   3. The SPA calls POST /v1/auth/google/exchange with the code and receives the session.
import { audit } from "../db.js";
import { badRequest, conflict, notFound, unauthorized, forbidden } from "../errors.js";
import { hashToken, newId, newToken, timingSafeEqualHex } from "../lib/crypto.js";
import { businessDate, nowIso } from "../lib/dates.js";
import * as v from "../lib/validate.js";
import { SECURITY_HEADERS } from "../middleware/security.js";
import { requireBusiness, createSession, userPublic } from "./auth.js";
import { getBusiness } from "../services.js";
import { DEMO, demoEndDate, demoExists, seedDemoData } from "../services/demoSeed.js";

const STATE_TTL_MS = 10 * 60 * 1000;
const CODE_TTL_MS = 2 * 60 * 1000;
const COOKIE_NAME = "umkm_oauth_state";

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isHttps(req) {
  return String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";
}

function stateCookie(req, value, maxAgeSec) {
  const parts = [`${COOKIE_NAME}=${encodeURIComponent(value)}`, "Path=/v1/auth/google", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSec}`];
  if (isHttps(req)) parts.push("Secure");
  return parts.join("; ");
}

function redirect(res, location, extraHeaders = {}) {
  res.writeHead(302, { Location: location, "Cache-Control": "no-store", ...SECURITY_HEADERS, ...extraHeaders });
  res.end();
}

function requestOrigin(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() || "http";
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "localhost").split(",")[0].trim();
  return `${proto}://${host}`;
}

function cleanExpired(db) {
  const now = nowIso();
  db.prepare("DELETE FROM oauth_states WHERE expires_at < ?").run(now);
  db.prepare("DELETE FROM oauth_codes WHERE expires_at < ?").run(now);
}

function findOrCreateState(db, fields) {
  cleanExpired(db);
  const state = newToken();
  const expires = new Date(Date.now() + STATE_TTL_MS).toISOString();
  db.prepare("INSERT INTO oauth_states (state_hash, mode, user_id, session_id, redirect_to, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    hashToken(state), fields.mode, fields.userId || null, fields.sessionId || null, fields.redirectTo || null, expires, nowIso()
  );
  return state;
}

function memberFor(db, userId) {
  return db.prepare("SELECT business_id, role FROM business_members WHERE user_id = ? ORDER BY created_at LIMIT 1").get(userId) || null;
}

function hasUsablePin(user) {
  return Boolean(user && user.phone && !String(user.phone).startsWith("google:") && String(user.pin_hash || "").startsWith("scrypt$"));
}

// Registers Google routes + public auth config. `google` is a client with:
//   enabled, redirectUri, buildAuthUrl({state, redirectUri}), exchangeAndVerify({code, redirectUri})
export function registerGoogleAuthRoutes(router, { google, appOrigin = "", sessionTtlHours }) {
  const enabled = Boolean(google && google.enabled);

  function originFor(req) {
    return appOrigin || requestOrigin(req);
  }
  function redirectUriFor(req) {
    return (google && google.redirectUri) || `${originFor(req)}/v1/auth/google/callback`;
  }
  function fail(res, req, code, headers = {}) {
    redirect(res, `${originFor(req)}/?google_error=${encodeURIComponent(code)}`, headers);
  }

  // Public client configuration for the sign-in screen (no secrets).
  router.add("GET", "/v1/auth/config", ({ db }) => ({ body: { google_enabled: enabled, demo_enabled: demoExists(db) } }), { auth: false });

  // Step 1 (login / sign-up): redirect the browser to Google.
  router.add(
    "GET",
    "/v1/auth/google/start",
    ({ db, req, res }) => {
      if (!enabled) return fail(res, req, "not_configured");
      const state = findOrCreateState(db, { mode: "login" });
      const url = google.buildAuthUrl({ state, redirectUri: redirectUriFor(req) });
      return redirect(res, url, { "Set-Cookie": stateCookie(req, state, STATE_TTL_MS / 1000) });
    },
    { auth: false, rateLimit: { limit: 30, windowMs: 10 * 60 * 1000 } }
  );

  // Step 1 (link to the signed-in account): returns the Google URL; the SPA navigates to it.
  router.add("POST", "/v1/auth/google/link/start", ({ db, req, res, session }) => {
    if (!enabled) throw badRequest("Login Google belum dikonfigurasi di server ini.");
    const state = findOrCreateState(db, { mode: "link", userId: session.user_id, sessionId: session.id });
    const url = google.buildAuthUrl({ state, redirectUri: redirectUriFor(req) });
    res.setHeader("Set-Cookie", stateCookie(req, state, STATE_TTL_MS / 1000));
    return { body: { url } };
  });

  // Step 2: Google redirects here.
  router.add(
    "GET",
    "/v1/auth/google/callback",
    async ({ db, req, res, query, ip }) => {
      const clearCookie = { "Set-Cookie": stateCookie(req, "", 0) };
      if (!enabled) return fail(res, req, "not_configured", clearCookie);
      const stateParam = typeof query.state === "string" ? query.state : "";
      const cookieState = parseCookies(req)[COOKIE_NAME] || "";
      const stateRow = stateParam ? db.prepare("SELECT * FROM oauth_states WHERE state_hash = ?").get(hashToken(stateParam)) : null;
      // One-time use: remove the state row as soon as it is read.
      if (stateRow) db.prepare("DELETE FROM oauth_states WHERE state_hash = ?").run(hashToken(stateParam));
      const cookieOk = Boolean(cookieState && stateParam && timingSafeEqualHex(hashToken(cookieState), hashToken(stateParam)));
      if (!stateRow || !cookieOk || stateRow.expires_at < nowIso()) return fail(res, req, "state", clearCookie);
      if (query.error) return fail(res, req, query.error === "access_denied" ? "cancelled" : "cancelled", clearCookie);
      if (typeof query.code !== "string" || !query.code) return fail(res, req, "cancelled", clearCookie);

      let claims;
      try {
        claims = await google.exchangeAndVerify({ code: query.code, redirectUri: redirectUriFor(req) });
      } catch {
        return fail(res, req, "token_exchange", clearCookie);
      }
      const sub = String(claims.sub || "");
      const email = claims.email ? String(claims.email).trim().toLowerCase() : null;
      const emailVerified = claims.email_verified === true || claims.email_verified === "true";
      const now = nowIso();

      try {
        if (stateRow.mode === "link") {
          const user = db.prepare("SELECT * FROM users WHERE id = ?").get(stateRow.user_id);
          if (!user || user.status !== "active") return fail(res, req, "account_disabled", clearCookie);
          const owner = db.prepare("SELECT id FROM users WHERE google_sub = ?").get(sub);
          if (owner && owner.id !== user.id) return fail(res, req, "google_in_use", clearCookie);
          if (user.google_sub && user.google_sub !== sub) return fail(res, req, "link_conflict", clearCookie);
          // Link only the already-authenticated account from the state row.
          let nextEmail = user.email || null;
          if (!nextEmail && email && emailVerified) {
            const taken = db.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(email, user.id);
            if (!taken) nextEmail = email;
          }
          db.prepare("UPDATE users SET google_sub = ?, google_email = ?, google_linked_at = ?, email = ?, updated_at = ? WHERE id = ?").run(sub, email, now, nextEmail, now, user.id);
          const member = memberFor(db, user.id);
          if (member) audit(db, { businessId: member.business_id, actorUserId: user.id, action: "auth.google_link", entityType: "user", entityId: user.id, detail: { google_email: email }, ip });
          return redirect(res, `${originFor(req)}/?google=linked`, clearCookie);
        }

        // Login / sign-up mode
        let user = db.prepare("SELECT * FROM users WHERE google_sub = ?").get(sub);
        if (user) {
          if (user.status !== "active") return fail(res, req, "account_disabled", clearCookie);
        } else {
          if (!emailVerified) return fail(res, req, "email_unverified", clearCookie);
          // Never auto-merge with an existing account that has the same email, even if the
          // email matches: the owner must sign in with the original method and link Google.
          if (email) {
            const existing = db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email);
            if (existing) return fail(res, req, "account_exists", clearCookie);
          }
          let name = (claims.name ? String(claims.name).trim().slice(0, 80) : "") || (email ? email.split("@")[0].slice(0, 80) : "Pengguna Google");
          if (name.length < 2) name = "Pengguna Google";
          const id = newId();
          // Phone + PIN login stay usable for other accounts. Google-only users have a
          // synthetic phone key and an unusable PIN hash (they cannot sign in with a PIN).
          const syntheticPhone = `google:${sub}`;
          db.prepare(
            "INSERT INTO users (id, phone, name, pin_hash, email, created_at, google_sub, google_email, google_linked_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          ).run(id, syntheticPhone, name, `!google:${newToken()}`, email, now, sub, email, now, now);
          user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
        }
        db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now, user.id);
        const member = memberFor(db, user.id);
        const session = createSession(db, user.id, member ? member.business_id : null, member ? member.role : null, sessionTtlHours);
        if (member) audit(db, { businessId: member.business_id, actorUserId: user.id, action: "login", entityType: "user", entityId: user.id, detail: { method: "google" }, ip });
        cleanExpired(db);
        const code = newToken();
        db.prepare("INSERT INTO oauth_codes (code_hash, token, expires_at, created_at) VALUES (?, ?, ?, ?)").run(hashToken(code), session.token, new Date(Date.now() + CODE_TTL_MS).toISOString(), now);
        return redirect(res, `${originFor(req)}/?google=ok&code=${encodeURIComponent(code)}`, clearCookie);
      } catch {
        return fail(res, req, "server_error", clearCookie);
      }
    },
    { auth: false, rateLimit: { limit: 60, windowMs: 10 * 60 * 1000 } }
  );

  // Step 3: the SPA exchanges the one-time code for the session token.
  router.add(
    "POST",
    "/v1/auth/google/exchange",
    ({ db, body }) => {
      const code = v.str(body.code, "Kode login", { min: 10, max: 200 });
      const row = db.prepare("SELECT * FROM oauth_codes WHERE code_hash = ?").get(hashToken(code));
      if (row) db.prepare("DELETE FROM oauth_codes WHERE code_hash = ?").run(hashToken(code));
      if (!row || row.expires_at < nowIso()) throw unauthorized("Kode login Google tidak valid atau sudah kedaluwarsa. Coba lagi.");
      const session = db.prepare("SELECT * FROM sessions WHERE token_hash = ?").get(hashToken(row.token));
      if (!session || session.revoked_at || session.expires_at < nowIso()) throw unauthorized("Sesi Google tidak valid. Coba lagi.");
      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(session.user_id);
      if (!user || user.status !== "active") throw unauthorized("Akun tidak aktif.");
      return {
        body: {
          token: row.token,
          expires_at: session.expires_at,
          user: userPublic(user),
          business_id: session.business_id || null,
          role: session.role || null,
        },
      };
    },
    { auth: false, rateLimit: { limit: 60, windowMs: 10 * 60 * 1000 } }
  );

  // Google account status for the signed-in user (Security settings).
  router.add("GET", "/v1/auth/google/status", ({ db, session }) => {
    const user = db.prepare("SELECT google_sub, google_email, phone, pin_hash FROM users WHERE id = ?").get(session.user_id);
    if (!user) throw notFound("Akun tidak ditemukan.");
    return {
      body: {
        enabled,
        linked: Boolean(user.google_sub),
        google_email: user.google_email || null,
        can_unlink: Boolean(user.google_sub) && hasUsablePin(user),
      },
    };
  });

  // Unlink Google from the signed-in account. Google-only accounts must set a PIN first.
  router.add("POST", "/v1/auth/google/unlink", ({ db, session, ip }) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(session.user_id);
    if (!user) throw notFound("Akun tidak ditemukan.");
    if (!user.google_sub) throw badRequest("Akun ini tidak terhubung ke Google.");
    if (!hasUsablePin(user)) throw conflict("Akun ini hanya bisa masuk lewat Google. Lepas Google tidak tersedia untuk akun tanpa nomor HP dan PIN.");
    db.prepare("UPDATE users SET google_sub = NULL, google_email = NULL, google_linked_at = NULL, updated_at = ? WHERE id = ?").run(nowIso(), user.id);
    if (session.business_id) audit(db, { businessId: session.business_id, actorUserId: user.id, action: "auth.google_unlink", entityType: "user", entityId: user.id, ip });
    return { body: { ok: true } };
  });
}

// Demo entry routes: "Try Demo" sign-in and reset of the isolated demo environment only.
export function registerDemoRoutes(router, { sessionTtlHours }) {
  // Sign in to the dedicated demo account. Mirrors POST /v1/auth/login.
  router.add(
    "POST",
    "/v1/auth/demo",
    ({ db, ip }) => {
      const row = db
        .prepare(
          "SELECT u.*, m.business_id, m.role FROM businesses b JOIN business_members m ON m.business_id = b.id JOIN users u ON u.id = m.user_id WHERE b.is_demo = 1 AND m.role = 'owner' ORDER BY b.created_at LIMIT 1"
        )
        .get();
      if (!row) throw notFound("Lingkungan demo belum tersedia. Jalankan perintah seed demo terlebih dahulu.");
      if (row.status !== "active") throw unauthorized("Akun demo tidak aktif.");
      const session = createSession(db, row.id, row.business_id, row.role, sessionTtlHours);
      const now = nowIso();
      db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now, row.id);
      audit(db, { businessId: row.business_id, actorUserId: row.id, action: "login", entityType: "user", entityId: row.id, detail: { method: "demo" }, ip });
      return {
        body: {
          token: session.token,
          expires_at: session.expires_at,
          user: userPublic(row),
          business_id: row.business_id,
          role: row.role,
          demo: true,
        },
      };
    },
    { auth: false, rateLimit: { limit: 20, windowMs: 5 * 60 * 1000 } }
  );

  // Reset (rebuild) the demo dataset. Only the owner of the demo business may call it, and
  // seedDemoData() only deletes rows that belong to businesses with is_demo = 1.
  router.add(
    "POST",
    "/v1/demo/reset",
    ({ db, session, ip }) => {
      const businessId = requireBusiness(session);
      const business = getBusiness(db, businessId);
      if (!business.is_demo) throw forbidden("Data demo hanya bisa direset di lingkungan demo.");
      const result = seedDemoData(db, { reset: true, today: demoEndDate(businessDate(new Date(), DEMO.timezone, 0)), actorUserId: session.user_id });
      audit(db, { businessId: DEMO.businessId, actorUserId: session.user_id, action: "demo.reset", entityType: "business", entityId: DEMO.businessId, detail: { counts: result.counts }, ip });
      return { body: { ok: true, business_name: result.business_name, from: result.from, to: result.to, counts: result.counts } };
    },
    { roles: ["owner"] }
  );
}
