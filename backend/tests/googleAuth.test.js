import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import { startTestServer, api, createOwner } from "./helpers.js";
import { createGoogleClient, GOOGLE_JWKS_URL, GOOGLE_TOKEN_URL } from "../src/services/googleAuth.js";

// Fake Google OAuth client for route tests (no network, no real credentials).
function fakeGoogle(claimsOrFn, { failCode = null } = {}) {
  return {
    enabled: true,
    redirectUri: "https://app.test/v1/auth/google/callback",
    buildAuthUrl: ({ state, redirectUri }) => `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}&client_id=fake&response_type=code&scope=openid%20email%20profile`,
    async exchangeAndVerify({ code, redirectUri }) {
      if (failCode && code === failCode) throw new Error("token_exchange_failed");
      assert.equal(redirectUri, "https://app.test/v1/auth/google/callback");
      return typeof claimsOrFn === "function" ? claimsOrFn(code) : claimsOrFn;
    },
  };
}

function cookiesFrom(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
  return raw;
}
function cookieHeader(setCookies) {
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

async function startLogin(base) {
  const res = await fetch(base + "/v1/auth/google/start", { redirect: "manual" });
  assert.equal(res.status, 302);
  const location = res.headers.get("location");
  const state = new URL(location).searchParams.get("state");
  const setCookies = cookiesFrom(res);
  assert.ok(setCookies.some((c) => c.startsWith("umkm_oauth_state=") && /HttpOnly/i.test(c) && /SameSite=Lax/i.test(c)), "state cookie is HttpOnly and SameSite=Lax");
  return { location, state, cookie: cookieHeader(setCookies) };
}

async function callback(base, { state, code = "auth-code", error = null, cookie = null, extraQuery = "" }) {
  const q = new URLSearchParams();
  if (state) q.set("state", state);
  if (error) q.set("error", error);
  else if (code) q.set("code", code);
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${base}/v1/auth/google/callback?${q.toString()}${extraQuery}`, { redirect: "manual", headers });
  assert.equal(res.status, 302);
  return { location: res.headers.get("location"), setCookies: cookiesFrom(res) };
}

async function exchange(base, code) {
  return api(base, "POST", "/v1/auth/google/exchange", { body: { code } });
}

test("Google auth: disabled configuration hides the option and rejects start", async () => {
  const s = await startTestServer();
  try {
    const cfg = await api(s.base, "GET", "/v1/auth/config");
    assert.equal(cfg.status, 200);
    assert.deepEqual(cfg.json, { google_enabled: false, demo_enabled: false });
    const start = await fetch(s.base + "/v1/auth/google/start", { redirect: "manual" });
    assert.equal(start.status, 302);
    assert.equal(start.headers.get("location"), "https://app.test/?google_error=not_configured");
    const cb = await fetch(s.base + "/v1/auth/google/callback?code=x&state=y", { redirect: "manual" });
    assert.equal(cb.status, 302);
    assert.match(cb.headers.get("location"), /google_error=not_configured/);
    const ex = await exchange(s.base, "some-code-value-123");
    assert.equal(ex.status, 401);
    const linkStart = await api(s.base, "POST", "/v1/auth/google/link/start");
    assert.equal(linkStart.status, 401, "link requires sign-in");
  } finally {
    await s.close();
  }
});

test("Google auth: new user sign-up creates an account and session, code is one-time", async () => {
  const claims = { sub: "google-sub-new-1", email: "dewi.google@example.com", email_verified: true, name: "Dewi Google" };
  const s = await startTestServer({ google: fakeGoogle(claims) });
  try {
    const cfg = await api(s.base, "GET", "/v1/auth/config");
    assert.equal(cfg.json.google_enabled, true);

    const { location, state, cookie } = await startLogin(s.base);
    assert.match(location, /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
    assert.match(location, /redirect_uri=https%3A%2F%2Fapp\.test%2Fv1%2Fauth%2Fgoogle%2Fcallback/);
    assert.match(location, /scope=openid(\+|%20)email(\+|%20)profile/);
    assert.match(location, /response_type=code/);

    const cb = await callback(s.base, { state, cookie });
    assert.equal(cb.location, `https://app.test/?google=ok&code=${new URL(cb.location).searchParams.get("code")}`);
    assert.ok(cb.setCookies.some((c) => c.startsWith("umkm_oauth_state=;") && /Max-Age=0/.test(c)), "state cookie cleared");
    const code = new URL(cb.location).searchParams.get("code");
    assert.ok(!cb.location.includes("token"), "session token is never placed in the URL");

    const ex = await exchange(s.base, code);
    assert.equal(ex.status, 200);
    assert.ok(ex.json.token);
    assert.equal(ex.json.user.name, "Dewi Google");
    assert.equal(ex.json.user.email, "dewi.google@example.com");
    assert.equal(ex.json.user.google_linked, true);
    assert.equal(ex.json.business_id, null);
    assert.equal(ex.json.role, null);

    // One-time code: second exchange fails.
    const again = await exchange(s.base, code);
    assert.equal(again.status, 401);

    // The session works and starts without a business (goes to onboarding).
    const me = await api(s.base, "GET", "/v1/auth/me", { token: ex.json.token });
    assert.equal(me.status, 200);
    assert.equal(me.json.business, null);
    assert.equal(me.json.user.google_linked, true);

    // Synthetic phone key + unusable PIN: phone + PIN login cannot access this account.
    const privatePhone = s.db.prepare("SELECT phone, pin_hash FROM users WHERE google_sub = ?").get("google-sub-new-1");
    assert.equal(privatePhone.phone, "google:google-sub-new-1");
    assert.match(privatePhone.pin_hash, /^!google:/);
    const pinLogin = await api(s.base, "POST", "/v1/auth/login", { body: { phone: "080000000000", pin: "1234" } });
    assert.equal(pinLogin.status, 401);

    // Google user can create a business and become its owner.
    const biz = await api(s.base, "POST", "/v1/businesses", { token: ex.json.token, body: { name: "Warung Dewi" } });
    assert.equal(biz.status, 201);
    const me2 = await api(s.base, "GET", "/v1/auth/me", { token: ex.json.token });
    assert.equal(me2.json.business.name, "Warung Dewi");
    assert.equal(me2.json.role, "owner");
  } finally {
    await s.close();
  }
});

test("Google auth: existing Google user signs in again without a duplicate account", async () => {
  const claims = { sub: "google-sub-existing", email: "existing.g@example.com", email_verified: true, name: "Budi Google" };
  const s = await startTestServer({ google: fakeGoogle(claims) });
  try {
    const first = await startLogin(s.base);
    const cb1 = await callback(s.base, { state: first.state, cookie: first.cookie });
    const ex1 = await exchange(s.base, new URL(cb1.location).searchParams.get("code"));
    assert.equal(ex1.status, 200);
    const userId = ex1.json.user.id;

    const second = await startLogin(s.base);
    const cb2 = await callback(s.base, { state: second.state, cookie: second.cookie });
    const ex2 = await exchange(s.base, new URL(cb2.location).searchParams.get("code"));
    assert.equal(ex2.status, 200);
    assert.equal(ex2.json.user.id, userId, "same account is reused");
    assert.notEqual(ex2.json.token, ex1.json.token, "a new session is created");
    assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM users WHERE google_sub = ?").get("google-sub-existing").n, 1);
    assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM users").get().n, 1);

    // Logout revokes the session; the other session stays valid.
    const out = await api(s.base, "POST", "/v1/auth/logout", { token: ex2.json.token });
    assert.equal(out.status, 200);
    assert.equal((await api(s.base, "GET", "/v1/auth/me", { token: ex2.json.token })).status, 401);
    assert.equal((await api(s.base, "GET", "/v1/auth/me", { token: ex1.json.token })).status, 200);

    // Revoke other sessions works for Google sessions too.
    const third = await startLogin(s.base);
    const cb3 = await callback(s.base, { state: third.state, cookie: third.cookie });
    const ex3 = await exchange(s.base, new URL(cb3.location).searchParams.get("code"));
    const rev = await api(s.base, "POST", "/v1/auth/sessions/revoke-others", { token: ex3.json.token });
    assert.equal(rev.status, 200);
    assert.equal(rev.json.revoked, 1);
    assert.equal((await api(s.base, "GET", "/v1/auth/me", { token: ex3.json.token })).status, 200);
    assert.equal((await api(s.base, "GET", "/v1/auth/me", { token: ex1.json.token })).status, 401);
  } finally {
    await s.close();
  }
});

test("Google auth: existing email is not auto-merged; linking requires a signed-in session", async () => {
  const claims = { sub: "google-sub-link-1", email: "sari.link@example.com", email_verified: true, name: "Sari Link" };
  const s = await startTestServer({ google: fakeGoogle(claims) });
  try {
    const owner = await createOwner(s.base, { phone: "081200001111", name: "Bu Sari", business: "Warung Sari" });
    await api(s.base, "PATCH", "/v1/profile", { token: owner.token, body: { email: "sari.pribadi@example.com" } });

    // 1) Google login with an email that belongs to an existing account -> no auto-merge.
    s.db.prepare("UPDATE users SET email = ? WHERE id = ?").run("sari.link@example.com", owner.userId);
    const blocked = await startLogin(s.base);
    const cbBlocked = await callback(s.base, { state: blocked.state, cookie: blocked.cookie });
    assert.equal(cbBlocked.location, "https://app.test/?google_error=account_exists");
    assert.equal(s.db.prepare("SELECT google_sub FROM users WHERE id = ?").get(owner.userId).google_sub, null);
    assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM users").get().n, 1, "no duplicate account created");

    // 2) Signed-in owner starts the link flow.
    const linkStart = await api(s.base, "POST", "/v1/auth/google/link/start", { token: owner.token });
    assert.equal(linkStart.status, 200);
    const url = new URL(linkStart.json.url);
    const state = url.searchParams.get("state");
    const cookie = cookieHeader(linkStart.headers.getSetCookie ? linkStart.headers.getSetCookie() : [linkStart.headers.get("set-cookie")]);

    const cbLinked = await callback(s.base, { state, cookie });
    assert.equal(cbLinked.location, "https://app.test/?google=linked");

    const status = await api(s.base, "GET", "/v1/auth/google/status", { token: owner.token });
    assert.equal(status.json.enabled, true);
    assert.equal(status.json.linked, true);
    assert.equal(status.json.google_email, "sari.link@example.com");
    assert.equal(status.json.can_unlink, true);

    // Audit entry written for the link.
    const audit = await api(s.base, "GET", "/v1/audit-logs?action=auth.google_link", { token: owner.token });
    assert.equal(audit.json.logs.length, 1);
    assert.equal(audit.json.logs[0].actor.id, owner.userId);

    // 3) Signing in with Google now reaches the same account and business.
    const login = await startLogin(s.base);
    const cbLogin = await callback(s.base, { state: login.state, cookie: login.cookie });
    assert.match(cbLogin.location, /\?google=ok&code=/);
    const ex = await exchange(s.base, new URL(cbLogin.location).searchParams.get("code"));
    assert.equal(ex.status, 200);
    assert.equal(ex.json.user.id, owner.userId, "linked account is used");
    assert.equal(ex.json.business_id, s.db.prepare("SELECT business_id FROM business_members WHERE user_id = ?").get(owner.userId).business_id);
    assert.equal(ex.json.role, "owner");
    assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM users").get().n, 1, "no new user for linked login");

    // 4) Another account cannot claim the same Google identity.
    const other = await createOwner(s.base, { phone: "081200002222", name: "Pak Lain", business: "Warung Lain" });
    const otherLink = await api(s.base, "POST", "/v1/auth/google/link/start", { token: other.token });
    const otherCookie = cookieHeader(otherLink.headers.getSetCookie ? otherLink.headers.getSetCookie() : [otherLink.headers.get("set-cookie")]);
    const cbOther = await callback(s.base, { state: new URL(otherLink.json.url).searchParams.get("state"), cookie: otherCookie });
    assert.equal(cbOther.location, "https://app.test/?google_error=google_in_use");
    assert.equal(s.db.prepare("SELECT google_sub FROM users WHERE id = ?").get(other.userId).google_sub, null);

    // 5) Unlinking requires a usable PIN; owner has one, so it works and revokes the link.
    const unlink = await api(s.base, "POST", "/v1/auth/google/unlink", { token: owner.token });
    assert.equal(unlink.status, 200);
    const status2 = await api(s.base, "GET", "/v1/auth/google/status", { token: owner.token });
    assert.equal(status2.json.linked, false);
    // Original phone + PIN login still works.
    const pinLogin = await api(s.base, "POST", "/v1/auth/login", { body: { phone: "081200001111", pin: "1234" } });
    assert.equal(pinLogin.status, 200);
  } finally {
    await s.close();
  }
});

test("Google auth: Google-only account cannot unlink, and linking conflict is rejected", async () => {
  const claims = { sub: "google-sub-g1", email: "only.google@example.com", email_verified: true, name: "Only Google" };
  const conflictClaims = { sub: "google-sub-unowned-new", email: "new.unowned@example.com", email_verified: true, name: "New Google" };
  const s = await startTestServer({ google: fakeGoogle((code) => (code === "CONFLICT" ? conflictClaims : claims)) });
  try {
    const flow = await startLogin(s.base);
    const cb = await callback(s.base, { state: flow.state, cookie: flow.cookie });
    const ex = await exchange(s.base, new URL(cb.location).searchParams.get("code"));
    assert.equal(ex.status, 200);
    const status = await api(s.base, "GET", "/v1/auth/google/status", { token: ex.json.token });
    assert.equal(status.json.linked, true);
    assert.equal(status.json.can_unlink, false);
    const unlink = await api(s.base, "POST", "/v1/auth/google/unlink", { token: ex.json.token });
    assert.equal(unlink.status, 409);

    // Linking a different Google identity to an already-linked session is rejected.
    const owner = await createOwner(s.base, { phone: "081200003333", name: "Owner Link Conflict", business: "Usaha Konflik" });
    s.db.prepare("UPDATE users SET google_sub = ?, google_email = ? WHERE id = ?").run("google-sub-old", "old@example.com", owner.userId);
    const linkStart = await api(s.base, "POST", "/v1/auth/google/link/start", { token: owner.token });
    const cookie = cookieHeader(linkStart.headers.getSetCookie ? linkStart.headers.getSetCookie() : [linkStart.headers.get("set-cookie")]);
    // Incoming Google identity is not owned by anyone, but the signed-in account is already linked to another one.
    const cb2 = await callback(s.base, { state: new URL(linkStart.json.url).searchParams.get("state"), cookie, code: "CONFLICT" });
    assert.equal(cb2.location, "https://app.test/?google_error=link_conflict");
    assert.equal(s.db.prepare("SELECT google_sub FROM users WHERE id = ?").get(owner.userId).google_sub, "google-sub-old");
    // An incoming Google identity that belongs to another account is rejected as well.
    const linkStart2 = await api(s.base, "POST", "/v1/auth/google/link/start", { token: owner.token });
    const cookie2 = cookieHeader(linkStart2.headers.getSetCookie ? linkStart2.headers.getSetCookie() : [linkStart2.headers.get("set-cookie")]);
    const cb3 = await callback(s.base, { state: new URL(linkStart2.json.url).searchParams.get("state"), cookie: cookie2, code: "CONFLICT2" });
    assert.equal(cb3.location, "https://app.test/?google_error=google_in_use");
  } finally {
    await s.close();
  }
});

test("Google auth: cancelled, unverified, bad state, replay, and token exchange failures are handled", async () => {
  const claims = { sub: "google-sub-fail", email: "fail.google@example.com", email_verified: true, name: "Fail User" };
  const s = await startTestServer({ google: fakeGoogle((code) => (code === "BADCODE" ? { ...claims, email_verified: false } : claims), { failCode: "EXFAIL" }) });
  try {
    // Cancelled by the user on Google's screen.
    const c1 = await startLogin(s.base);
    const cancelled = await callback(s.base, { state: c1.state, cookie: c1.cookie, error: "access_denied" });
    assert.equal(cancelled.location, "https://app.test/?google_error=cancelled");
    // The state was consumed and cannot be replayed.
    const replay = await callback(s.base, { state: c1.state, cookie: c1.cookie, code: "auth-code" });
    assert.equal(replay.location, "https://app.test/?google_error=state");

    // Missing cookie -> CSRF check fails.
    const c2 = await startLogin(s.base);
    const noCookie = await callback(s.base, { state: c2.state, code: "auth-code" });
    assert.equal(noCookie.location, "https://app.test/?google_error=state");
    // Mismatched cookie/state.
    const c3 = await startLogin(s.base);
    const c4 = await startLogin(s.base);
    const mismatch = await callback(s.base, { state: c3.state, cookie: c4.cookie, code: "auth-code" });
    assert.equal(mismatch.location, "https://app.test/?google_error=state");

    // Expired state row.
    const c5 = await startLogin(s.base);
    s.db.prepare("UPDATE oauth_states SET expires_at = ? WHERE 1 = 1").run("2000-01-01T00:00:00.000Z");
    const expired = await callback(s.base, { state: c5.state, cookie: c5.cookie, code: "auth-code" });
    assert.equal(expired.location, "https://app.test/?google_error=state");

    // Token exchange failure.
    const c6 = await startLogin(s.base);
    const exFail = await callback(s.base, { state: c6.state, cookie: c6.cookie, code: "EXFAIL" });
    assert.equal(exFail.location, "https://app.test/?google_error=token_exchange");

    // Unverified Google email for a new account.
    const c7 = await startLogin(s.base);
    const unverified = await callback(s.base, { state: c7.state, cookie: c7.cookie, code: "BADCODE" });
    assert.equal(unverified.location, "https://app.test/?google_error=email_unverified");
    assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM users").get().n, 0, "no account is created on failure");

    // A valid flow still works after the failures.
    const c8 = await startLogin(s.base);
    const ok = await callback(s.base, { state: c8.state, cookie: c8.cookie, code: "GOOD" });
    assert.match(ok.location, /\?google=ok&code=/);
    const ex = await exchange(s.base, new URL(ok.location).searchParams.get("code"));
    assert.equal(ex.status, 200);
  } finally {
    await s.close();
  }
});

test("Google ID token verification: RS256 signature, issuer, audience, expiry, and JWKS caching", async () => {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-kid-1", alg: "RS256", use: "sig" };
  const b64u = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  function sign(payload, header = { alg: "RS256", kid: "test-kid-1", typ: "JWT" }) {
    const signingInput = `${b64u(header)}.${b64u(payload)}`;
    const signer = createSign("RSA-SHA256");
    signer.update(signingInput);
    signer.end();
    return `${signingInput}.${signer.sign(privateKey).toString("base64url")}`;
  }
  let jwksCalls = 0;
  const fetchImpl = async (url) => {
    if (url === GOOGLE_JWKS_URL) {
      jwksCalls += 1;
      return { ok: true, headers: { get: () => "public, max-age=1800" }, json: async () => ({ keys: [jwk] }) };
    }
    if (url === GOOGLE_TOKEN_URL) {
      return { ok: true, headers: { get: () => null }, json: async () => ({ id_token: sign({ sub: "s", iss: "https://accounts.google.com", aud: "cid-1", exp: 2000000000 }) }) };
    }
    throw new Error("unexpected url " + url);
  };
  const now = () => new Date("2026-12-17T00:00:00Z");
  const client = createGoogleClient({ clientId: "cid-1", clientSecret: "secret-1" }, { fetchImpl, now });
  const base = { sub: "user-sub", email: "a@example.com", email_verified: true, iss: "https://accounts.google.com", aud: "cid-1", iat: Math.floor(now().getTime() / 1000), exp: Math.floor(now().getTime() / 1000) + 7200 };

  const good = sign(base);
  const payload = await client.verifyIdToken(good);
  assert.equal(payload.sub, "user-sub");
  assert.equal(jwksCalls, 1);

  // Second verification within cache lifetime does not fetch JWKS again.
  await client.verifyIdToken(good);
  assert.equal(jwksCalls, 1);

  await assert.rejects(() => client.verifyIdToken(sign({ ...base, aud: "other-client" })), /invalid_audience/);
  await assert.rejects(() => client.verifyIdToken(sign({ ...base, iss: "https://evil.example" })), /invalid_issuer/);
  await assert.rejects(() => client.verifyIdToken(sign({ ...base, exp: Math.floor(now().getTime() / 1000) - 10 })), /token_expired/);
  // Tampered payload keeps the old signature -> signature check fails.
  const parts = good.split(".");
  const tampered = `${parts[0]}.${b64u({ ...base, sub: "attacker" })}.${parts[2]}`;
  await assert.rejects(() => client.verifyIdToken(tampered), /invalid_signature/);
  // Wrong algorithm.
  await assert.rejects(() => client.verifyIdToken(sign(base, { alg: "HS256", kid: "test-kid-1" })), /invalid_alg/);
  // Unknown key id triggers one refresh, then fails.
  await assert.rejects(() => client.verifyIdToken(sign(base, { alg: "RS256", kid: "unknown-kid" })), /unknown_key/);
  assert.equal(jwksCalls, 2);
  // Malformed token.
  await assert.rejects(() => client.verifyIdToken("not-a-jwt"), /invalid_token/);
  // Token endpoint exchange delegates verification.
  const viaExchange = await client.exchangeAndVerify({ code: "abc", redirectUri: "https://app.test/v1/auth/google/callback" });
  assert.equal(viaExchange.aud, "cid-1");
  // (The token-endpoint fixture uses exp 2033, which is valid at the fixed test clock.)

  // Expired JWKS cache refetches.
  let t = now().getTime();
  const timedClient = createGoogleClient({ clientId: "cid-1", clientSecret: "secret-1" }, { fetchImpl, now: () => new Date(t) });
  await timedClient.verifyIdToken(good);
  const before = jwksCalls;
  t += 3600 * 1000;
  await timedClient.verifyIdToken(good);
  assert.equal(jwksCalls, before + 1);
});
