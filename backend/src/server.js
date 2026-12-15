import { createServer as createHttpServer } from "node:http";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { loadConfig } from "./config/index.js";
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
import { registerAnalyticsRoutes } from "./controllers/analyticsController.js";
import { registerSettingsRoutes } from "./controllers/settingsController.js";

// Compose the HTTP app: middleware + domain modules + controllers.
export function buildApp({ db, frontendDir = null, sessionTtlHours = 24 * 30, maxBodyBytes } = {}) {
  const router = createRouter({ db, frontendDir, sessionTtlHours, maxBodyBytes });
  registerAuthRoutes(router, { sessionTtlHours });
  registerCatalogRoutes(router);
  registerSalesRoutes(router);
  registerExpenseRoutes(router);
  registerInventoryRoutes(router);
  registerClosingRoutes(router);
  registerReportRoutes(router);
  registerInsightRoutes(router);
  registerAnalyticsRoutes(router);
  registerSettingsRoutes(router);
  router.add("GET", "/v1/health", () => ({ body: { ok: true, service: "umkm-os", time: new Date().toISOString() } }), { auth: false });
  return router;
}

export function startServer(overrides = {}) {
  const cfg = loadConfig(process.env, overrides);
  if (cfg.dbPath !== ":memory:") mkdirSync(dirname(cfg.dbPath), { recursive: true });
  const db = openDb(cfg.dbPath);
  const router = buildApp({
    db,
    frontendDir: cfg.serveFrontend ? cfg.frontendDir : null,
    sessionTtlHours: cfg.sessionTtlHours,
    maxBodyBytes: cfg.maxBodyBytes,
  });
  const server = createHttpServer(router.handle);
  server.listen(cfg.port, cfg.host);
  return { server, db, router, config: cfg };
}
