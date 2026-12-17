import { AppError, badRequest } from "./errors.js";
import { createAuthenticator } from "./middleware/auth.js";
import { createRateLimiter } from "./middleware/rateLimit.js";
import { sendBuffer, sendJson, sendText } from "./middleware/security.js";
import { createStaticHandler } from "./middleware/staticFiles.js";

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

export function createRouter({ db, frontendDir = null, sessionTtlHours = 24 * 30, maxBodyBytes = 100 * 1024 }) {
  const routes = [];
  const rateCheck = createRateLimiter();
  const authenticate = createAuthenticator(db);
  const serveStatic = createStaticHandler(frontendDir);

  function add(method, pattern, handler, opts = {}) {
    const { regex, keys } = compilePath(pattern);
    routes.push({
      method,
      regex,
      keys,
      handler,
      auth: opts.auth !== false,
      roles: opts.roles || null,
      rateLimit: opts.rateLimit || null,
    });
  }

  function readBody(req) {
    return new Promise((resolveBody, reject) => {
      let size = 0;
      const chunks = [];
      req.on("data", (c) => {
        size += c.length;
        if (size > maxBodyBytes) {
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
      } else if (result && result.__buffer !== undefined) {
        sendBuffer(res, result.status || 200, result.__buffer, result.headers || {});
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
      // Log only the stack. Request bodies and tokens are never logged.
      console.error("[error]", err && err.stack ? err.stack : err);
      sendJson(res, 500, { error: { code: "INTERNAL", message: "Terjadi kesalahan di server." } });
    }
  }

  return { add, handle };
}
