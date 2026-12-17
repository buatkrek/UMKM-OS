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
import { registerGoogleAuthRoutes, registerDemoRoutes } from "./modules/googleAuthRoutes.js";
import { registerAuditRoutes, registerOnboardingRoutes } from "./modules/audit.js";
import { createGoogleClient } from "./services/googleAuth.js";

// Compose the HTTP app: middleware + domain modules + controllers.
// `google` is an OAuth client (tests inject a fake); when absent a client is built from config.
export function buildApp({ db, frontendDir = null, sessionTtlHours = 24 * 30, maxBodyBytes, google = null, appOrigin = "" } = {}) {
  const router = createRouter({ db, frontendDir, sessionTtlHours, maxBodyBytes });
  const googleClient = google || createGoogleClient({});
  registerAuthRoutes(router, { sessionTtlHours });
  registerGoogleAuthRoutes(router, { google: googleClient, appOrigin, sessionTtlHours });
  registerDemoRoutes(router, { sessionTtlHours });
  registerCatalogRoutes(router);
  registerSalesRoutes(router);
  registerExpenseRoutes(router);
  registerInventoryRoutes(router);
  registerClosingRoutes(router);
  registerReportRoutes(router);
  registerInsightRoutes(router);
  registerAnalyticsRoutes(router);
  registerSettingsRoutes(router);
  registerAuditRoutes(router);
  registerOnboardingRoutes(router);
  router.add("GET", "/v1/health", () => ({ body: { ok: true, service: "umkm-os", time: new Date().toISOString() } }), { auth: false });
  return router;
}

export function startServer(overrides = {}) {
  const cfg = loadConfig(process.env, overrides);
  if (cfg.dbPath !== ":memory:") mkdirSync(dirname(cfg.dbPath), { recursive: true });
  const db = openDb(cfg.dbPath);
  // A fake client can be injected in tests (objects with buildAuthUrl/exchangeAndVerify).
  const google = overrides.google && typeof overrides.google.buildAuthUrl === "function" ? overrides.google : createGoogleClient(cfg.google);
  const router = buildApp({
    db,
    frontendDir: cfg.serveFrontend ? cfg.frontendDir : null,
    sessionTtlHours: cfg.sessionTtlHours,
    maxBodyBytes: cfg.maxBodyBytes,
    google,
    appOrigin: cfg.appOrigin,
  });
  const server = createHttpServer(router.handle);
  server.listen(cfg.port, cfg.host);
  return { server, db, router, config: cfg };
}
