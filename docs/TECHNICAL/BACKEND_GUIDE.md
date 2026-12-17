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
| `tests/operations.test.js` (new) | Purchase → opname → waste movements and role limits; expense list/void/report exclusion; adding an existing user as cashier |

Result 2026-12-17: **36 tests, 36 pass**.
