# BACKEND GUIDE

**Applies to:** v0.2 backend in `backend/`. Node.js 24 (ESM), `node:http`, `node:sqlite`, `node:crypto`, `node:test`. Zero npm dependencies. Replaces `docs/CODEBASE_GUIDE.md` (archived).

## Layers

```
HTTP request
  → http.js router (middleware: security headers, body limit, auth, rate limit, static)
    → controllers/ (analyticsController, settingsController)
    → modules/     (auth, catalog, sales, expenses, inventory, closing, reports, insights)
      → services/  (periods, analyticsService, analyticsInsights, reportService, settingsService)
        → repositories/ (analyticsRepository, settingsRepository)
          → db.js (openDb, tx, audit) → SQLite
```

- **modules/** keep the proven domain routes from v0.1. `modules/reports.js` is now route-only; the summary logic lives in `services/reportService.js` and the SQL in `repositories/analyticsRepository.js`.
- **controllers/** are thin route registration files for the new features.
- **services/** hold business rules and formulas; they do not touch HTTP.
- **repositories/** hold SQL for analytics and settings; all statements are parameterized and scoped by `business_id` or `user_id`.
- **middleware/** holds security headers, auth helpers, rate limit, and the static file handler (`staticFiles.js` serves `frontend/`).

## Request lifecycle (`src/http.js`)

1. Security headers are attached to every response (`middleware/security.js`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and a strict CSP (`default-src 'self'`; no inline scripts, no external origins).
2. Non-`/v1` `GET`/`HEAD` requests are offered to the static handler when `frontendDir` is set.
3. Body is read as JSON with a size limit (`MAX_BODY_BYTES`, default 100 KB); invalid JSON → 400.
4. Routes are matched. `{ auth: false }` skips authentication (health, register, login). `{ roles: ["owner"] }` enforces the role after authentication.
5. The session is validated against `sessions` (token hash, expiry, `revoked_at`, user status).
6. The handler returns `{ body }`, `{ status, body }`, or `{ __text, headers }` for CSV. Errors are thrown as `AppError` and mapped to `{ error: { code, message } }` with no stack traces.
7. Rate limits (`middleware/rateLimit.js`) apply to login/register and are in memory, keyed by socket IP.

## Configuration (`src/config/index.js`)

| Env var | Default | Meaning |
|---|---|---|
| `PORT` | 3000 | HTTP port |
| `HOST` | 0.0.0.0 | Bind address |
| `DB_PATH` | `backend/data/umkm-os.db` | SQLite file |
| `FRONTEND_DIR` | `<repo>/frontend` | Static folder to serve |
| `SERVE_FRONTEND` | `1` | `0` disables static serving |
| `SESSION_TTL_HOURS` | 720 (30 days) | Session lifetime |
| `MAX_BODY_BYTES` | 102400 | JSON body limit |

`loadConfig(env, overrides)` is pure so tests can pass `port: 0`, `dbPath: ":memory:"`, and a temp `frontendDir`.

## Key modules and services

| File | Responsibility |
|---|---|
| `services/periods.js` | `resolvePeriods(businessDate(today), { period, date, from, to, compare, from_b, to_b })` → `{ period_a, period_b }` with calendar rules, clamping, and same-elapsed-days fairness |
| `repositories/analyticsRepository.js` | SQL for period metrics, daily rows, monthly rows, top products, expense categories; excludes `voided` sales and voided expenses; uses `hpp_snapshot` |
| `services/analyticsService.js` | `metricsFor`, `compareMetrics`, `buildAnalyticsReport`, `parseAnalyticsQuery` |
| `services/analyticsInsights.js` | Rule-based insight cards for the analytics report; returns stable `code`, `action_code`, `params` so the UI can translate them |
| `services/reportService.js` | 7/30-day summary, top products, daily series, expense categories, CSV export |
| `services/settingsService.js` | Profile view/update, preferences get/update, session list/revoke; validation, audit, isolation |
| `repositories/settingsRepository.js` | SQL for `users`, `user_settings`, `sessions` |
| `modules/insights.js` | Insight cards (with `code`, `params`, `action_code`, `data_refs`), Copilot (accepts `lang`), simulator, dead stock, feedback |
| `modules/auth.js` | Register/login/logout/change PIN/me, business create/update, members; `change-pin` revokes other sessions and writes audit |

## Conventions

- Money is integer rupiah; round half-up with `roundRupiah` in `lib/money.js`.
- Never delete financial rows. Use void/reversal.
- Business id always comes from the session (`requireBusiness(session)`), never from the request body.
- Validate input with `lib/validate.js` (`str`, `int`, `enumm`, `dateStr`, ...).
- Errors: user-facing messages are Indonesian; `AppError` codes are stable.
- Add tests for every business rule change.

## Adding an endpoint

1. Decide the role: public, any authenticated user, or `{ roles: ["owner"] }`.
2. Add the route in the right module/controller; keep SQL in a repository when it is non-trivial.
3. Scope queries by `business_id` from the session.
4. Add an API test in `backend/tests/` using `startTestServer()`.
5. Document it in `docs/API_DOCUMENTATION.md`.

## Adding a migration

1. Back up the database.
2. Append `{ version: N+1, name, sql }` in `src/migrations.js`. Never edit an applied migration.
3. Additive SQL only (`CREATE TABLE`, `ALTER TABLE ADD COLUMN`, `CREATE INDEX`).
4. Run `npm test` and `node src/migrate.js` on a copy.

## Tests

`cd backend && npm test` uses `node --test` and discovers `tests/*.test.js`:

| File | Covers |
|---|---|
| `tests/hpp.test.js` | Unit tests: HPP, units, money, dates, crypto |
| `tests/api.test.js` | HTTP integration: auth, catalog, stock, sales, voids, expenses, closing, day lock, reports, CSV, isolation, RBAC, insights/copilot/simulator |
| `tests/analytics.test.js` | Period rules, comparison fairness, formulas, voided exclusion, ownership, custom ranges |
| `tests/settings.test.js` | Settings validation and isolation, profile, sessions, revoke others, change PIN, business preferences, currency IDR-only |

Result on 2026-12-15 (session 4): **33 tests, 33 pass**. Tests use an in-memory SQLite DB and an ephemeral HTTP port (`tests/helpers.js`).

## Running

```bash
cd backend
npm run migrate     # apply pending migrations
npm run seed        # optional, empty DB only
npm start           # http://localhost:3000 (API + frontend/)
npm run dev         # auto-restart on file change
npm test
```
