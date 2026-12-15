import { createServer as createHttpServer } from "node:http";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./db.js";
import { createRouter } from "./http.js";
import { registerAuthRoutes } from "./modules/auth.js";
import { registerCatalogRoutes } from "./modules/catalog.js";
import { registerSalesRoutes } from "./modules/sales.js";
import { registerExpenseRoutes } from "./modules/expenses.js";
import { registerInventoryRoutes } from "./modules/inventory.js";
import { registerClosingRoutes } from "./modules/closing.js";
import { registerReportRoutes } from "./modules/reports.js";
import { registerInsightRoutes } from "./modules/insights.js";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PUBLIC_DIR = resolve(HERE, "../public");
export const DEFAULT_DB_PATH = resolve(HERE, "../data/umkm-os.db");

export function buildApp({ db, publicDir = DEFAULT_PUBLIC_DIR, sessionTtlHours = 24 * 30 }) {
  const router = createRouter({ db, publicDir, sessionTtlHours });
  registerAuthRoutes(router, { sessionTtlHours });
  registerCatalogRoutes(router);
  registerSalesRoutes(router);
  registerExpenseRoutes(router);
  registerInventoryRoutes(router);
  registerClosingRoutes(router);
  registerReportRoutes(router);
  registerInsightRoutes(router);
  router.add("GET", "/v1/health", () => ({ body: { ok: true, service: "umkm-os", time: new Date().toISOString() } }), { auth: false });
  return router;
}

export function startServer({ port = Number(process.env.PORT) || 3000, host = process.env.HOST || "0.0.0.0", dbPath = process.env.DB_PATH || DEFAULT_DB_PATH, publicDir = process.env.PUBLIC_DIR || DEFAULT_PUBLIC_DIR } = {}) {
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const db = openDb(dbPath);
  const router = buildApp({ db, publicDir });
  const server = createHttpServer(router.handle);
  server.listen(port, host);
  return { server, db, router };
}
