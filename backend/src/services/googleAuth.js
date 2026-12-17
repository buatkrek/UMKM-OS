// Google OAuth 2.0 / OpenID Connect helper (Authorization Code flow, backend only).
// The client secret never leaves the backend. ID tokens are verified locally with Google's
// public JWKS: RS256 signature, issuer, audience, and expiration are checked.
import { createPublicKey, createVerify } from "node:crypto";

export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

export function googleEnabled(cfg) {
  return Boolean(cfg && cfg.clientId && cfg.clientSecret);
}

export function createGoogleClient(cfg = {}, { fetchImpl = globalThis.fetch, now = () => new Date() } = {}) {
  let cache = { keys: new Map(), expiresAt: 0 };

  function cacheMaxAge(res) {
    const cc = res.headers && res.headers.get ? res.headers.get("cache-control") || "" : "";
    const m = /max-age=(\d+)/.exec(cc);
    const secs = m ? Number(m[1]) : 3600;
    return Math.min(Math.max(secs, 300), 3600) * 1000;
  }

  async function fetchJwks() {
    const res = await fetchImpl(GOOGLE_JWKS_URL, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("jwks_fetch_failed");
    const data = await res.json();
    if (!data || !Array.isArray(data.keys)) throw new Error("jwks_invalid");
    const keys = new Map();
    for (const jwk of data.keys) {
      if (jwk && jwk.kid && jwk.kty === "RSA") keys.set(jwk.kid, createPublicKey({ key: jwk, format: "jwk" }));
    }
    cache = { keys, expiresAt: now().getTime() + cacheMaxAge(res) };
    return keys;
  }

  async function getKey(kid) {
    if (!kid) throw new Error("missing_kid");
    if (cache.expiresAt <= now().getTime() || !cache.keys.has(kid)) {
      const keys = await fetchJwks();
      if (!keys.has(kid)) throw new Error("unknown_key");
    }
    return cache.keys.get(kid);
  }

  async function verifyIdToken(idToken) {
    const parts = String(idToken || "").split(".");
    if (parts.length !== 3) throw new Error("invalid_token");
    let header;
    let payload;
    try {
      header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
      payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    } catch {
      throw new Error("invalid_token");
    }
    if (header.alg !== "RS256") throw new Error("invalid_alg");
    const key = await getKey(header.kid);
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const valid = verifier.verify(key, Buffer.from(parts[2], "base64url"));
    if (!valid) throw new Error("invalid_signature");
    const ts = Math.floor(now().getTime() / 1000);
    if (!GOOGLE_ISSUERS.has(payload.iss)) throw new Error("invalid_issuer");
    if (payload.aud !== cfg.clientId) throw new Error("invalid_audience");
    if (typeof payload.exp !== "number" || payload.exp <= ts) throw new Error("token_expired");
    if (typeof payload.iat === "number" && payload.iat > ts + 300) throw new Error("invalid_iat");
    if (!payload.sub || typeof payload.sub !== "string") throw new Error("missing_sub");
    return payload;
  }

  return {
    enabled: googleEnabled(cfg),
    redirectUri: cfg.redirectUri || null,
    buildAuthUrl({ state, redirectUri }) {
      const q = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        include_granted_scopes: "true",
        prompt: "select_account",
      });
      return `${GOOGLE_AUTH_URL}?${q.toString()}`;
    },
    async exchangeAndVerify({ code, redirectUri }) {
      const body = new URLSearchParams({
        code,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      });
      const res = await fetchImpl(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body,
      });
      if (!res.ok) throw new Error("token_exchange_failed");
      const data = await res.json();
      if (!data || !data.id_token) throw new Error("missing_id_token");
      // The ID token comes directly from Google's token endpoint over TLS; its signature and
      // claims are still verified locally before it is trusted.
      return verifyIdToken(data.id_token);
    },
    verifyIdToken,
  };
}
