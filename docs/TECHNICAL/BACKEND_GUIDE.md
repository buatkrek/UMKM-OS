# BACKEND GUIDE — UMKM OS v0.2.1

Detailed guide from session 4: [../BACKEND_GUIDE.md](../BACKEND_GUIDE.md). API reference: [../API_DOCUMENTATION.md](../API_DOCUMENTATION.md). Database: [../DATABASE_GUIDE.md](../DATABASE_GUIDE.md).

## Stack and layout

Node.js 24 ESM, `node:http`, `node:sqlite`, `node:crypto`, `node:test`. Zero dependencies. Entry `backend/src/index.js` → `startServer()` in `server.js` → `buildApp()` registers middleware, modules, and controllers on `http.js`.

| Layer | Files | Responsibility |
|---|---|---|
| Config | `config/index.js` | env values and defaults (`PORT`, `HOST`, `DB_PATH`, `FRONTEND_DIR`, `SERVE_FRONTEND`, `SESSION_TTL_HOURS`, `MAX_BODY_BYTES`) |
| HTTP | `http.js` | Route matching, JSON body parsing with size limit, auth, role check, rate limit, static fallback, error mapping |
| Middleware | `security.js`, `auth.js`, `rateLimit.js`, `staticFiles.js` | Security headers, bearer session lookup, in-memory limiter, static serving with SPA fallback |
| Controllers | `analyticsController.js`, `settingsController.js` | Analytics report/summary; profile, settings, sessions |
| Modules | `auth`, `catalog`, `sales`, `expenses`, `inventory`, `closing`, `reports`, `insights` | Domain routes; `reports.js` is route-only |
| Services | `periods`, `analyticsService`, `analyticsInsights`, `reportService`, `settingsService` | Period rules, metrics, insight cards, classic report sums, profile/settings logic |
| Repositories | `analyticsRepository`, `settingsRepository` | SQL for analytics and settings |
| Lib | `crypto`, `dates`, `hpp`, `money`, `stock`, `validate` | PIN hashing/verify, business date, HPP and totals, rounding, stock ledger queries, input validation |
| DB | `db.js`, `migrations.js`, `migrate.js`, `seed.js` | SQLite connection, `tx()`, `audit()`, append-only migrations v1 + v2, CLI migrate/seed |

## Conventions

- Errors: throw `badRequest` (400), `unauthorized` (401), `forbidden` (403), `notFound` (404), `conflict` (409), `unprocessable` (422) from `errors.js`. `http.js` formats `{ error: { code, message, details } }`. Messages are Indonesian (known issue K-01).
- Auth: opaque bearer token, hash stored in `sessions`; expired or revoked → 401. Role checks via route option `{ roles: ["owner"] }`.
- Money: integer rupiah; HPP snapshots stored on `transaction_items`; revenue = completed sales totals; COGS = `SUM(ROUND(hpp_snapshot * qty))`.
- Stock: append-only `inventory_movements`; sales write `sale` movements, void writes `sale_reversal`, purchases write `purchase`, opname writes `opname`, waste writes `waste`.
- Audit: sensitive writes call `audit(db, { businessId, actorUserId, action, entityType, entityId, detail, ip })`.
- Business day: `resolveDate` + `assertDayOpen`; closed days reject sale/expense/void/purchase/opname/waste.

## Session-5 changes

- **No route, schema, or formula changes.** Migration v2 remains the latest; the development database was not reset.
- `POST /v1/auth/change-pin` still returns 401 for a wrong old PIN (contract unchanged, covered by `settings.test.js`). The frontend now handles that 401 correctly.
- Existing routes gained UI and tests: `POST /v1/inventory/waste`, `GET /v1/inventory/movements`, `GET /v1/expenses`, `POST /v1/expenses/:id/void`, `POST /v1/business/members` (existing registered user case).

## Tests

```bash
cd backend && npm test
```

| File | Coverage |
|---|---|
| `tests/helpers.js` | Test server on an in-memory DB + `api()` + owner factory |
| `tests/hpp.test.js` | HPP formula, unit conversion, profit/margin, sale totals, business date, PIN hashing |
| `tests/api.test.js` | Auth, onboarding, roles, products/recipes, sales/void, purchases, closing, reports, CSV, insights, Copilot, simulator, isolation |
| `tests/analytics.test.js` | Periods, fair comparisons, metrics, exclusions, insights |
| `tests/settings.test.js` | Preferences, isolation, profile, sessions, change PIN, business preferences, cashier limits |
| `tests/operations.test.js` | Purchase → opname → waste movements and role limits; expense list/void/report exclusion; adding an existing user as cashier |
| `tests/export.test.js` (session 6) | Excel export: custom range + comparison, month/quarter/year/custom ranges equal to the Analytics report, empty period, RBAC/validation/isolation, large full-year export |
| `tests/demo.test.js` (session 6) | Demo dataset coverage and relationships, totals/HPP snapshots/stock ledger/closing cash integrity, analytics + export + simulator + dead stock consistency, Copilot answers vs SQL, isolation and reproducible reset, unavailable demo entry |
| `tests/googleAuth.test.js` (session 6) | Google auth with a fake client (disabled config, new sign-up + one-time code, existing login/logout/revoked session, no auto-merge + linking + conflicts, Google-only unlink, cancelled/unverified/bad state/replay/expired/exchange failure) and real RS256 + JWKS verification |
| `tests/maturity.test.js` (session 6) | Audit log details/filters/pagination/immutability/RBAC/isolation; cashier permission matrix; onboarding checklist progress and report-view event |

Result 2026-12-17 (session 6): **57 tests, 57 pass**.

## Session 6 backend modules (v0.3.0)

| File | Responsibility |
|---|---|
| `src/lib/xlsx.js` | Zero-dependency XLSX writer: ZIP (deflate + CRC32), workbook/worksheets/styles XML, inline strings, number formats, frozen panes, autofilter, merges, widths. Exports `buildXlsx`, `STYLE`, `colLetter`, `excelDateSerial` |
| `src/services/analyticsExport.js` | `buildAnalyticsWorkbook(db, businessId, filters, ctx)` and `analyticsExportFilename(report)`; 7 sheets, notes, totals, summary/unavailable handling |
| `src/controllers/analyticsController.js` | `GET /v1/analytics/export.xlsx` (owner) |
| `src/repositories/analyticsRepository.js` | Added `exportTransactions`, `exportSaleItems`, `exportExpenses`, `productPerformance` |
| `src/http.js`, `src/middleware/security.js` | `{ __buffer, status, headers }` responses via `sendBuffer` with security headers |
| `src/services/demoSeed.js` | Deterministic demo dataset (`DEMO`, `PRODUCTS`, `INGREDIENTS`, `ingredientCostAt`, `demoExists`, `demoEndDate`, `seedDemoData`) |
| `src/seedDemo.js` | CLI: `node src/seedDemo.js [--reset]` / `npm run seed:demo` / `npm run demo:reset` |
| `src/services/googleAuth.js` | `googleEnabled`, `createGoogleClient` (buildAuthUrl, exchangeAndVerify, verifyIdToken, JWKS cache; injectable `fetchImpl`, `now`) |
| `src/modules/googleAuthRoutes.js` | Google routes (`/v1/auth/config`, `/start`, `/callback`, `/exchange`, `/link/start`, `/status`, `/unlink`) and demo routes (`POST /v1/auth/demo`, `POST /v1/demo/reset`) |
| `src/modules/audit.js` | `GET /v1/audit-logs`, `GET /v1/onboarding`, `POST /v1/onboarding/event` |
| `src/modules/insights.js` | `answerAdvanced()` historical intents in front of existing Copilot intents; `copilotPeriod()` for named years/last year; existing insights/dead-stock/feedback untouched |
| `src/config/index.js` | `google: { clientId, clientSecret, redirectUri }`, `appOrigin` |
| `src/server.js` | `buildApp({ ..., google, appOrigin })`; `startServer` injects a fake Google client only when `overrides.google.buildAuthUrl` is a function, otherwise `createGoogleClient(cfg.google)` |
| `src/modules/auth.js`, `src/services/settingsService.js` | `userPublic` includes `google_linked`/`google_email`; `businessPublic` includes `is_demo`; `/v1/auth/me` selects Google columns |
| `src/lib/crypto.js` | Added `timingSafeEqualHex` |
| `tests/helpers.js` | `startTestServer({ google, appOrigin, ... })` defaults to Google disabled and `appOrigin: "https://app.test"` |

Operational scripts live in `scripts/`: `backup.sh`, `restore.sh`, `db-check.mjs` (see `docs/SECURITY/BACKUP_AND_RECOVERY.md`).
