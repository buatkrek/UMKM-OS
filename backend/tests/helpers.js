import { once } from "node:events";
import { startServer } from "../src/server.js";

export async function startTestServer(overrides = {}) {
  // Tests never use real Google credentials: Google stays disabled unless a fake client is injected.
  const { server, db } = startServer({ port: 0, host: "127.0.0.1", dbPath: ":memory:", google: { enabled: false }, appOrigin: "https://app.test", ...overrides });
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    db,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export async function api(base, method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(base + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, headers: res.headers };
}

export async function createOwner(base, { phone = "081111111111", name = "Bu Sari", pin = "1234", business = "Warung Bu Sari" } = {}) {
  const reg = await api(base, "POST", "/v1/auth/register", { body: { phone, name, pin } });
  if (reg.status !== 201) throw new Error(`register failed: ${reg.status} ${reg.text}`);
  const login = await api(base, "POST", "/v1/auth/login", { body: { phone, pin } });
  if (login.status !== 200) throw new Error(`login failed: ${login.status} ${login.text}`);
  const token = login.json.token;
  if (business) {
    const biz = await api(base, "POST", "/v1/businesses", { token, body: { name: business } });
    if (biz.status !== 201) throw new Error(`business failed: ${biz.status} ${biz.text}`);
  }
  return { token, phone, pin, userId: reg.json.user.id };
}
