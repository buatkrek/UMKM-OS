import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { SECURITY_HEADERS } from "./security.js";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

// Serves the separate frontend/ folder when the backend is the single origin.
export function createStaticHandler(frontendDir) {
  if (!frontendDir) return () => false;
  const root = resolve(frontendDir);
  const indexFile = resolve(root, "index.html");
  return function serveStatic(req, res, pathname) {
    if (req.method !== "GET" && req.method !== "HEAD") return false;
    let rel;
    try {
      rel = decodeURIComponent(pathname);
    } catch {
      return false;
    }
    if (rel === "/") rel = "/index.html";
    let target = resolve(join(root, normalize(rel)));
    if (target !== root && !target.startsWith(root + sep)) return false;
    if (!existsSync(target) || !statSync(target).isFile()) {
      // Single-page app fallback for paths without a file extension (not for /v1 or assets).
      if (extname(rel) === "" && existsSync(indexFile)) target = indexFile;
      else return false;
    }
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
  };
}
