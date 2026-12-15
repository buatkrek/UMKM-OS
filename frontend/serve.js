// Standalone frontend dev server (zero dependencies). Serves frontend/ as static files
// and proxies /v1, /healthz, /readyz to the backend API. In production the backend can
// also serve frontend/ directly, so this server is optional.
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.FRONTEND_PORT || 5173);
const HOST = process.env.FRONTEND_HOST || "0.0.0.0";
const API_ORIGIN = (process.env.API_ORIGIN || "http://127.0.0.1:3000").replace(/\/$/, "");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

function proxy(req, res) {
  const target = new URL(req.url, API_ORIGIN);
  const headers = { ...req.headers, host: target.host };
  if (process.env.API_ORIGIN && !req.headers["x-forwarded-host"]) headers["x-forwarded-host"] = req.headers.host || "";
  const upstream = http.request(target, { method: req.method, headers }, (up) => {
    res.writeHead(up.statusCode || 502, up.headers);
    up.pipe(res);
  });
  upstream.on("error", () => {
    if (!res.headersSent) res.writeHead(502, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: { code: "proxy_error", message: `Backend tidak dapat dihubungi di ${API_ORIGIN}.` } }));
  });
  req.pipe(upstream);
}

async function serveStatic(req, res) {
  let rel = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.normalize(path.join(__dirname, rel));
  if (!file.startsWith(__dirname)) {
    res.writeHead(403, { "content-type": "text/plain" });
    res.end("Forbidden");
    return;
  }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error("not a file");
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-cache",
    });
    res.end(body);
  } catch {
    // SPA fallback for extension-less paths, 404 for missing assets.
    if (!path.extname(rel)) {
      try {
        const body = await readFile(path.join(__dirname, "index.html"));
        res.writeHead(200, { "content-type": TYPES[".html"] });
        res.end(body);
        return;
      } catch {
        /* fallthrough */
      }
    }
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = http.createServer((req, res) => {
  const p = (req.url || "/").split("?")[0];
  if (p === "/v1" || p.startsWith("/v1/") || p === "/healthz" || p === "/readyz") return proxy(req, res);
  return serveStatic(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`UMKM OS frontend: http://localhost:${PORT} (API proxy -> ${API_ORIGIN})`);
});
