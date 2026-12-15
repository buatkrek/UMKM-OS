import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { AppError, badRequest, forbidden, tooMany, unauthorized } from "./errors.js";
import { hashToken } from "./lib/crypto.js";
import { nowIso } from "./lib/dates.js";

const MAX_BODY = 100 * 1024;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

export function compilePath(pattern) {
  const keys = [];
  const regex = new RegExp(
    "^" +
      pattern.replace(/:([a-zA-Z]+)/g, (_, k) => {
        keys.push(k);
        return "([^/]+)";
      }) +
      "$"
  );
  return { regex, keys };
}

export function createRouter({ db, publicDir, sessionTtlHours = 24 * 30 }) {
  const routes = [];
  const rateBuckets = new Map();

  function add(method, pattern, handler, opts = {}) {
    const { regex, keys } = compilePath(pattern);
    routes.push({ method, regex, keys, handler, auth: opts.auth !== false, roles: opts.roles || null, rateLimit: opts.rateLimit || null, handlerPublic: opts.public === true });
  }

  function rateCheck(key, limit, windowMs) {
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }
    bucket.count += 1;
    if (bucket.count > limit) throw tooMany();
  }

  function sendJson(res, status, body) {
    const payload = JSON.stringify(body);
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(payload), "Cache-Control": "no-store", ...SECURITY_HEADERS });
    res.end(payload);
  }

  function sendText(res, status, text, headers = {}) {
    res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS, ...headers });
    res.end(text);
  }

  function authenticate(req, roleRequired) {
    const header = req.headers.authorization || "";
    const match = /^Bearer\s+([A-Za-z0-9_-]+)$/.exec(header);
    if (!match) throw unauthorized();
    const tokenHash = hashToken(match[1]);
    const session = db
      .prepare(
        "SELECT s.id, s.user_id, s.business_id, s.role, s.expires_at, s.revoked_at, u.name AS user_name, u.status AS user_status FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?"
      )
      .get(tokenHash);
    if (!session || session.revoked_at || session.user_status !== "active") throw unauthorized();
    if (session.expires_at < nowIso()) throw unauthorized();
    if (roleRequired && !roleRequired.includes(session.role)) throw forbidden();
    return session;
  }

  function serveStatic(req, res, pathname) {
    if (req.method !== "GET" && req.method !== "HEAD") return false;
    if (!publicDir) return false;
    let rel = decodeURIComponent(pathname);
    if (rel === "/") rel = "/index.html";
    const root = resolve(publicDir);
    const target = resolve(join(root, normalize(rel)));
    if (target !== root && !target.startsWith(root + sep)) return false;
    if (!existsSync(target) || !statSync(target).isFile()) return false;
    const ext = extname(target);
    const data = readFileSync(target);
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": data.length,
      "Cache-Control": ext === ".html" || ext === ".js" || ext === ".css" ? "no-cache" : "public, max-age=3600",
      ...SECURITY_HEADERS,
    });
    res.end(req.method === "HEAD" ? undefined : data);
    return true;
  }

  function readBody(req) {
    return new Promise((resolveBody, reject) => {
      let size = 0;
      const chunks = [];
      req.on("data", (c) => {
        size += c.length;
        if (size > MAX_BODY) {
          reject(new AppError(413, "PAYLOAD_TOO_LARGE", "Ukuran data terlalu besar."));
          req.destroy();
          return;
        }
        chunks.push(c);
      });
      req.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
      req.on("error", reject);
    });
  }

  async function handle(req, res) {
    try {
      const url = new URL(req.url, "http://localhost");
      const pathname = url.pathname;
      const ip = req.socket.remoteAddress || "unknown";
      if (!pathname.startsWith("/v1/")) {
        if (serveStatic(req, res, pathname)) return;
        sendJson(res, 404, { error: { code: "NOT_FOUND", message: "Halaman tidak ditemukan." } });
        return;
      }
      let matched = null;
      let params = {};
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.regex.exec(pathname);
        if (m) {
          matched = r;
          params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
          break;
        }
      }
      if (!matched) {
        sendJson(res, 404, { error: { code: "NOT_FOUND", message: "Endpoint tidak ditemukan." } });
        return;
      }
      if (matched.rateLimit) rateCheck(`${ip}:${pathname}`, matched.rateLimit.limit, matched.rateLimit.windowMs);
      const session = matched.auth ? authenticate(req, matched.roles) : null;
      let body = {};
      if (req.method === "POST" || req.method === "PATCH" || req.method === "PUT") {
        const raw = await readBody(req);
        if (raw.length > 0) {
          try {
            body = JSON.parse(raw);
          } catch {
            throw badRequest("Format data tidak valid. Gunakan JSON.");
          }
          if (body === null || typeof body !== "object" || Array.isArray(body)) throw badRequest("Format data tidak valid.");
        }
      }
      const query = Object.fromEntries(url.searchParams.entries());
      const result = await matched.handler({ db, params, query, body, session, ip, req, res });
      if (res.writableEnded) return;
      if (result === undefined) {
        sendJson(res, 200, { ok: true });
      } else if (result && result.__text !== undefined) {
        sendText(res, result.status || 200, result.__text, result.headers || {});
      } else {
        sendJson(res, result.status || 200, result.body ?? result);
      }
    } catch (err) {
      if (res.writableEnded) return;
      if (err instanceof AppError) {
        sendJson(res, err.status, { error: { code: err.code, message: err.message, details: err.details } });
        return;
      }
      if (err && /UNIQUE constraint failed/.test(String(err.message))) {
        sendJson(res, 409, { error: { code: "CONFLICT", message: "Data sudah ada." } });
        return;
      }
      console.error("[error]", err && err.stack ? err.stack : err);
      sendJson(res, 500, { error: { code: "INTERNAL", message: "Terjadi kesalahan di server." } });
    }
  }

  return { add, handle };
}
