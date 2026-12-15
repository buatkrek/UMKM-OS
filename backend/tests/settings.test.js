import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer, api, createOwner } from "./helpers.js";

let srv;
let base;
let owner;
let other;

before(async () => {
  srv = await startTestServer();
  base = srv.base;
  owner = await createOwner(base, { phone: "081111111113", name: "Bu Pemilik", business: "Warung Setting" });
  other = await createOwner(base, { phone: "081111111114", name: "Pak Lain", business: "Warung Lain" });
});

after(async () => {
  await srv.close();
});

test("settings: sensible defaults and persistence in the database", async () => {
  const s = await api(base, "GET", "/v1/settings", { token: owner.token });
  assert.equal(s.status, 200, s.text);
  assert.deepEqual(
    {
      theme: s.json.preferences.theme,
      language: s.json.preferences.language,
      date_format: s.json.preferences.date_format,
      number_format: s.json.preferences.number_format,
      default_period: s.json.preferences.default_period,
    },
    { theme: "system", language: "id", date_format: "DD MMM YYYY", number_format: "id-ID", default_period: "month" }
  );
  assert.equal(s.json.business.currency, "IDR");
  assert.deepEqual(s.json.options.themes, ["light", "dark", "system"]);
  assert.deepEqual(s.json.options.languages, ["id", "en"]);
  assert.deepEqual(s.json.options.currencies, ["IDR"]);

  const set = await api(base, "PATCH", "/v1/settings", {
    token: owner.token,
    body: { theme: "dark", language: "en", date_format: "DD/MM/YYYY", number_format: "en-US", default_period: "week" },
  });
  assert.equal(set.status, 200, set.text);
  assert.equal(set.json.preferences.theme, "dark");
  assert.equal(set.json.preferences.language, "en");

  // Persists across sessions (a new login sees the same settings)
  const login = await api(base, "POST", "/v1/auth/login", { body: { phone: owner.phone, pin: owner.pin } });
  const again = await api(base, "GET", "/v1/settings", { token: login.json.token });
  assert.equal(again.json.preferences.theme, "dark");
  assert.equal(again.json.preferences.language, "en");
  assert.equal(again.json.preferences.number_format, "en-US");

  // /auth/me exposes the preferences for fast startup
  const me = await api(base, "GET", "/v1/auth/me", { token: owner.token });
  assert.equal(me.json.preferences.theme, "dark");
  assert.equal(me.json.user.email, null);
  assert.equal(me.json.user.avatar, "brand");

  // Partial update keeps the other values
  const partial = await api(base, "PATCH", "/v1/settings", { token: owner.token, body: { theme: "light" } });
  assert.equal(partial.status, 200, partial.text);
  assert.equal(partial.json.preferences.theme, "light");
  assert.equal(partial.json.preferences.language, "en");

  // Audit trail exists
  const bizId = me.json.business.id;
  const logs = srv.db.prepare("SELECT action FROM audit_logs WHERE business_id = ? AND action = 'settings.update'").all(bizId);
  assert.equal(logs.length, 2);
});

test("settings: invalid values fail and one user's settings never affect another", async () => {
  for (const body of [
    { theme: "neon" },
    { language: "fr" },
    { date_format: "MM/DD" },
    { number_format: "de-DE" },
    { default_period: "decade" },
    { currency: "USD" },
    { theme: "dark", unknown_key: 1 },
    {},
  ]) {
    const r = await api(base, "PATCH", "/v1/settings", { token: owner.token, body });
    assert.equal(r.status, 400, `body ${JSON.stringify(body)} should be rejected: ${r.text}`);
  }

  const otherSettings = await api(base, "GET", "/v1/settings", { token: other.token });
  assert.equal(otherSettings.json.preferences.theme, "system");
  assert.equal(otherSettings.json.preferences.language, "id");
  await api(base, "PATCH", "/v1/settings", { token: other.token, body: { theme: "dark", language: "en" } });
  const ownerSettings = await api(base, "GET", "/v1/settings", { token: owner.token });
  assert.equal(ownerSettings.json.preferences.theme, "light");
});

test("profile: view and validated updates, no sensitive fields", async () => {
  const p = await api(base, "GET", "/v1/profile", { token: owner.token });
  assert.equal(p.status, 200, p.text);
  assert.equal(p.json.user.name, "Bu Pemilik");
  assert.equal(p.json.user.phone, owner.phone);
  assert.ok(p.json.user.created_at);
  assert.equal(p.json.account.role, "owner");
  assert.ok(p.json.account.active_sessions >= 1);
  assert.equal(p.json.business.name, "Warung Setting");
  const raw = JSON.stringify(p.json);
  assert.ok(!/pin_hash|pinHash|scrypt|token_hash/.test(raw), "no password or token hash in profile response");
  assert.equal("pin_hash" in p.json.user, false);

  const upd = await api(base, "PATCH", "/v1/profile", {
    token: owner.token,
    body: { name: "Bu Pemilik Baru", email: "Pemilik@Usaha.ID", avatar: "violet" },
  });
  assert.equal(upd.status, 200, upd.text);
  assert.equal(upd.json.user.name, "Bu Pemilik Baru");
  assert.equal(upd.json.user.email, "pemilik@usaha.id");
  assert.equal(upd.json.user.avatar, "violet");
  const me = await api(base, "GET", "/v1/auth/me", { token: owner.token });
  assert.equal(me.json.user.name, "Bu Pemilik Baru");
  assert.equal(me.json.user.email, "pemilik@usaha.id");

  for (const body of [
    { name: "A" },
    { name: "" },
    { email: "bukan-email" },
    { avatar: "rainbow" },
    {},
    { email: "bukan email@x" },
  ]) {
    const r = await api(base, "PATCH", "/v1/profile", { token: owner.token, body });
    assert.equal(r.status, 400, `body ${JSON.stringify(body)} should be rejected: ${r.text}`);
  }

  // Email must be unique across accounts
  const dup = await api(base, "PATCH", "/v1/profile", { token: other.token, body: { email: "pemilik@usaha.id" } });
  assert.equal(dup.status, 409, dup.text);

  // Clearing email is allowed
  const clear = await api(base, "PATCH", "/v1/profile", { token: other.token, body: { email: "" } });
  assert.equal(clear.status, 200, clear.text);
  assert.equal(clear.json.user.email, null);
});

test("sessions: list, revoke other sessions, and change PIN", async () => {
  // Start clean: only the current session stays active.
  await api(base, "POST", "/v1/auth/sessions/revoke-others", { token: owner.token });
  const second = await api(base, "POST", "/v1/auth/login", { body: { phone: owner.phone, pin: owner.pin } });
  assert.equal(second.status, 200, second.text);
  const token2 = second.json.token;

  const list = await api(base, "GET", "/v1/auth/sessions", { token: owner.token });
  assert.equal(list.status, 200, list.text);
  const active = list.json.sessions.filter((s) => s.active);
  assert.equal(active.length, 2);
  assert.equal(active.filter((s) => s.current).length, 1);
  assert.ok(!JSON.stringify(list.json).includes(token2), "session list never exposes tokens");

  const revoke = await api(base, "POST", "/v1/auth/sessions/revoke-others", { token: owner.token });
  assert.equal(revoke.status, 200, revoke.text);
  assert.equal(revoke.json.revoked, 1);
  assert.equal((await api(base, "GET", "/v1/auth/me", { token: token2 })).status, 401);
  assert.equal((await api(base, "GET", "/v1/auth/me", { token: owner.token })).status, 200);

  // Change PIN: wrong old PIN fails, correct old PIN revokes other sessions
  const third = await api(base, "POST", "/v1/auth/login", { body: { phone: owner.phone, pin: owner.pin } });
  const token3 = third.json.token;
  const wrong = await api(base, "POST", "/v1/auth/change-pin", { token: owner.token, body: { old_pin: "0000", new_pin: "5678" } });
  assert.equal(wrong.status, 401);
  const badPin = await api(base, "POST", "/v1/auth/change-pin", { token: owner.token, body: { old_pin: owner.pin, new_pin: "12" } });
  assert.equal(badPin.status, 400);
  const changed = await api(base, "POST", "/v1/auth/change-pin", { token: owner.token, body: { old_pin: owner.pin, new_pin: "5678" } });
  assert.equal(changed.status, 200, changed.text);
  assert.equal((await api(base, "GET", "/v1/auth/me", { token: token3 })).status, 401);
  assert.equal((await api(base, "GET", "/v1/auth/me", { token: owner.token })).status, 200);
  assert.equal((await api(base, "POST", "/v1/auth/login", { body: { phone: owner.phone, pin: owner.pin } })).status, 401);
  assert.equal((await api(base, "POST", "/v1/auth/login", { body: { phone: owner.phone, pin: "5678" } })).status, 200);
  owner.pin = "5678";
});

test("business preferences: owner edits business, currency stays IDR, cashier is blocked", async () => {
  const patched = await api(base, "PATCH", "/v1/business", {
    token: owner.token,
    body: { name: "Warung Setting Baru", timezone: "WITA", currency: "IDR", address: "Jl. Baru 2" },
  });
  assert.equal(patched.status, 200, patched.text);
  assert.equal(patched.json.business.name, "Warung Setting Baru");
  assert.equal(patched.json.business.timezone, "Asia/Makassar");
  assert.equal(patched.json.business.currency, "IDR");

  const usd = await api(base, "PATCH", "/v1/business", { token: owner.token, body: { currency: "USD" } });
  assert.equal(usd.status, 400, usd.text);

  // Changing currency never converts stored amounts
  const prod = await api(base, "POST", "/v1/products", { token: owner.token, body: { name: "Kopi", unit: "gelas", price: 15000, fixed_hpp: 5000 } });
  const sale = await api(base, "POST", "/v1/sales", { token: owner.token, body: { payment_method: "qris", items: [{ product_id: prod.json.product.id, qty: 1 }] } });
  assert.equal(sale.json.transaction.total, 15000);
  const sameCurrency = await api(base, "PATCH", "/v1/business", { token: owner.token, body: { currency: "IDR" } });
  assert.equal(sameCurrency.status, 200);
  const after = await api(base, "GET", `/v1/sales/${sale.json.transaction.id}`, { token: owner.token });
  assert.equal(after.json.transaction.total, 15000);

  // Cashier: can read profile/settings, cannot edit business
  await api(base, "POST", "/v1/business/members", { token: owner.token, body: { phone: "082222222223", name: "Kasir", pin: "4321", role: "cashier" } });
  const login = await api(base, "POST", "/v1/auth/login", { body: { phone: "082222222223", pin: "4321" } });
  const cashier = login.json.token;
  assert.equal((await api(base, "GET", "/v1/settings", { token: cashier })).status, 200);
  assert.equal((await api(base, "GET", "/v1/profile", { token: cashier })).status, 200);
  const setOwn = await api(base, "PATCH", "/v1/settings", { token: cashier, body: { theme: "dark" } });
  assert.equal(setOwn.status, 200, setOwn.text);
  assert.equal(ownSettingsTheme(await api(base, "GET", "/v1/settings", { token: owner.token })), "light", "cashier theme does not affect owner");
  const editBiz = await api(base, "PATCH", "/v1/business", { token: cashier, body: { name: "Diambil alih" } });
  assert.equal(editBiz.status, 403);
});

function ownSettingsTheme(res) {
  return res.json.preferences.theme;
}
