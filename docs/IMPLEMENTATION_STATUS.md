# IMPLEMENTATION STATUS

> **Superseded for current status (2026-12-17):** see [DEVELOPMENT/IMPLEMENTATION_STATUS.md](DEVELOPMENT/IMPLEMENTATION_STATUS.md) and [DEVELOPMENT/FEATURE_AUDIT.md](DEVELOPMENT/FEATURE_AUDIT.md). This page is the session-4 record and is kept for history.

**Last updated:** 2026-12-15 (session 4). **Branch:** `development/umkm-os-build`.
Statuses: NOT STARTED, IN PROGRESS, IMPLEMENTED, TESTED, BLOCKED, DEFERRED.
`TESTED` = the relevant automated tests passed (`backend`: 33/33; `frontend`: 4/4 on 2026-12-15) and, where noted, the flow was checked in a real browser.

## Architecture split (session 4)

| Feature | Status | Source | Tests | Notes / remaining |
|---|---|---|---|---|
| Separate `backend/` and `frontend/` folders | TESTED | `backend/`, `frontend/` | both suites | Moved with `git mv`; old client archived at `docs/archive/frontend-app-v0.1.js` |
| Backend layers (config, middleware, repositories, services, controllers) | TESTED | `backend/src/{config,middleware,repositories,services,controllers}` | all API tests | Existing modules kept; reports route-only |
| Backend serves `frontend/` static files | TESTED | `backend/src/middleware/staticFiles.js`, `config/index.js` | api.test.js (static), curl, browser | `FRONTEND_DIR`, `SERVE_FRONTEND=0` to disable |
| Standalone frontend dev server with `/v1` proxy | TESTED | `frontend/serve.js` | curl check (/, /src/main.js, /v1/health → 200) | Optional; `API_ORIGIN` |

## Financial analytics (session 4)

| Feature | Status | Source | Tests | Notes / remaining |
|---|---|---|---|---|
| Period resolution: day, week, month, quarter, year, custom | TESTED | `services/periods.js` | analytics.test.js | ISO week (Mon–Sun); custom max 366 days |
| Fair comparison: previous, year_ago, custom; incomplete = same elapsed days | TESTED | `services/periods.js`, `analyticsService.js` | analytics.test.js | Week year_ago = −364 days; date clamping |
| Metrics: revenue, COGS, gross profit, operating expenses, net profit, margin, transactions, average | TESTED | `repositories/analyticsRepository.js`, `services/analyticsService.js` | analytics.test.js | HPP snapshot; voided sales/expenses excluded; unpaid included and shown separately |
| Analytics report endpoint | TESTED | `controllers/analyticsController.js` | analytics.test.js | `GET /v1/analytics/report`; owner only |
| Explicit-range summary endpoint | TESTED | `controllers/analyticsController.js` | analytics.test.js | `GET /v1/analytics/summary` |
| by-day, monthly comparison, best/worst day, top products, expenses by category | TESTED | `analyticsService.js` | analytics.test.js | |
| Analytics insight rules with code/params/action_code | TESTED | `services/analyticsInsights.js` | analytics.test.js + frontend i18n.test.js | Localized in UI |
| Analytics UI: filters, metric cards, comparison bars, trend chart, monthly chart, daily table, insights, formula note | IMPLEMENTED, browser-checked | `frontend/src/pages/analytics.js`, `styles.css` | Playwright walkthrough on 2026-12-15 | Period/compare/custom changes, EN/ID, light/dark, 320–1024 px overflow checks, no page errors |

## Profile and settings (session 4)

| Feature | Status | Source | Tests | Notes / remaining |
|---|---|---|---|---|
| Migration v2: users.email/avatar/updated_at, businesses.currency, user_settings, indexes | TESTED | `migrations.js` | settings.test.js, dev DB migrated | Additive only; backup before migrate |
| Profile view/update (name, email, avatar preset) | TESTED | `settingsService.js`, `settingsController.js` | settings.test.js | Email optional, unique; no verification |
| Preferences: theme, language, date_format, number_format, default_period | TESTED | `settingsService.js`, `repositories/settingsRepository.js` | settings.test.js | Per user; unknown keys rejected |
| Extended `/v1/auth/me` (email, avatar, preferences) and `/v1/business` (currency) | TESTED | `modules/auth.js` | settings.test.js, api.test.js | Currency IDR only |
| Business preferences edit by owner (incl. currency IDR) | TESTED | `modules/auth.js` | settings.test.js | Cashier blocked (403) |
| Session list, revoke other sessions | TESTED | `settingsService.js`, `modules/auth.js` | settings.test.js | Scoped to user |
| Change PIN revokes other sessions + audit | TESTED | `modules/auth.js` | settings.test.js | Current session stays active |
| Theme light/dark/system | IMPLEMENTED, browser-checked | `frontend/src/services/preferences.js`, `styles.css` | Playwright: toggle + reload persistence | System follows `prefers-color-scheme` live |
| Language id/en with instant switch and persistence | TESTED (i18n) + browser-checked | `frontend/src/i18n/{id,en,index}.js` | frontend i18n.test.js; Playwright | Money stays IDR |
| Settings screen: profile, appearance, language, business, security | IMPLEMENTED, browser-checked | `frontend/src/pages/settings.js` | Playwright walkthrough of all five sections | PIN change/session revoke confirmed via API tests; browser check covered rendering and toggles |
| Profile menu in top bar | IMPLEMENTED, browser-checked | `frontend/src/shell.js` | Playwright | Links to each settings section + logout |
| Localized insight cards and Copilot (`lang`) | TESTED | `frontend/src/components/ui.js`, `backend/src/modules/insights.js` | api.test.js, analytics.test.js, i18n.test.js | API fallback text stays Indonesian |

## Core platform (v0.1, kept)

| Feature | Status | Source | Tests | Notes / remaining |
|---|---|---|---|---|
| Migrations + SQLite | TESTED | `backend/src/db.js`, `migrations.js`, `migrate.js` | all API tests | Migrations v1 + v2 |
| Dev seed | IMPLEMENTED | `backend/src/seed.js` | manual run | Refuses non-empty DB |
| Register / login / logout / change PIN | TESTED | `modules/auth.js`, `lib/crypto.js` | api.test.js, hpp.test.js, settings.test.js | PIN only; no OTP |
| Rate limits | IMPLEMENTED | `middleware/rateLimit.js` | not unit-tested | In-memory; 15 login / 5 min |
| Business onboarding + settings | TESTED | `modules/auth.js` | api.test.js, settings.test.js | Timezone, day start, cash tolerance, currency |
| Roles owner/cashier + staff add | TESTED | `modules/auth.js` | RBAC test | Cashier cannot see reports, analytics, insights, members, voids, product edits |
| Business data isolation | TESTED | all modules | isolation tests | |
| Audit log | TESTED | `db.js` + modules | audit checks on void, profile, settings, PIN | Append-only; no read endpoint yet |
| Products + categories + archive | TESTED | `modules/catalog.js` | catalog test | |
| Ingredients + unit conversion | TESTED | `catalog.js`, `lib/hpp.js` | unit + API tests | Mass, volume, count units |
| Recipes, yield, waste, HPP | TESTED | `catalog.js`, `lib/hpp.js` | hpp.test.js + API | |
| HPP recompute on purchase | TESTED | `inventory.js`, `catalog.js` | API test | Uses last unit cost |
| Sales (cash/QRIS/transfer/other/unpaid), discount, change | TESTED | `modules/sales.js` | API tests | Snapshot + `client_id` idempotency |
| Sale void + stock reversal | TESTED | `modules/sales.js` | API test | Owner only, same open day |
| Expenses (till/other) + void | TESTED | `modules/expenses.js` | API tests | Owner void, same open day |
| Stock purchases, expiry lots, opname, waste | TESTED (purchases) / IMPLEMENTED (opname, waste) | `modules/inventory.js` | purchases tested | Opname/waste routes not covered by tests yet |
| Automatic inventory deduction | TESTED | `sales.js`, `lib/stock.js` | API tests | Unique index blocks double deduction |
| Daily closing preview + close + history + day lock | TESTED | `modules/closing.js` | API test | Note required for any difference |
| Dashboard | TESTED | `modules/reports.js` | API test | |
| Reports summary, top products, by day, expenses by category | TESTED | `services/reportService.js`, `modules/reports.js` | API test, analytics.test.js | Estimated profit labelled |
| CSV export | TESTED | `modules/reports.js` | API test | sales/expenses/products |
| Insights (rule-based cards with code/params) | TESTED | `modules/insights.js` | API test, i18n.test.js | No LLM |
| Copilot Q&A (rule-based, id/en) | TESTED | `modules/insights.js` | API test | Intents: profit, products, expenses, stock, pricing |
| Business Simulator + break-even | TESTED | `modules/insights.js` | API test | Fixed costs = recorded expenses |
| Dead Stock Rescue | IMPLEMENTED | `modules/insights.js` | API smoke test | No recommendation tracking/outcome |
| Smart Business Guardian | IMPLEMENTED | `modules/insights.js` | API test | Cash difference > tolerance, unusual expense |
| Feedback on insights | TESTED | `modules/insights.js` | API test | Stored in audit log only |
| Web client (mobile-first, ID + EN, light + dark) | IMPLEMENTED, browser-checked | `frontend/` | Playwright walkthrough on 2026-12-15 | No UI automation tests in repo |
| UI/UX design system (v0.1 session 3, extended in v0.2 with dark tokens, settings, charts) | IMPLEMENTED, browser-checked | `frontend/styles.css` | Browser check 320/360/390/1024 px, no overflow, no page errors | Screenshots in `docs/screenshots/` |

## Not started / blocked

| Feature | Status | Why / dependency |
|---|---|---|
| PR creation on GitHub from this environment | BLOCKED | No `gh` CLI and no GitHub token in env; compare link provided in final report |
| Flutter Android app | NOT STARTED | No Flutter/Dart/Java/Android SDK in the environment |
| Offline-first local DB + sync (`/sync/push`, `/sync/pull`) | NOT STARTED | Needs the mobile client |
| Receipt OCR, voice input | NOT STARTED | Needs provider choice and credentials |
| LLM wording for insights/Copilot | NOT STARTED | Needs provider and consent |
| SMS/WhatsApp OTP, email verification | NOT STARTED | Needs provider |
| PDF export, share image | NOT STARTED | — |
| Subscription billing / plan limits | NOT STARTED | Pricing test first |
| Multi-outlet UI | DEFERRED | Data model supports outlets; one default outlet |
| Backend error message localization (id/en) | NOT STARTED | API error text is Indonesian only; codes are stable |
| Avatar photo upload | NOT STARTED | Needs object storage + moderation decision |
| Data export/account deletion (privacy rights) | NOT STARTED | CSV export covers sales/expenses/products only |
| Automated backup, CI, monitoring | NOT STARTED | Deployment phase |
| HTTPS / production deployment | NOT STARTED | Needs hosting account and domain |
| OpenAPI file | NOT STARTED | Markdown spec exists |

## Known bugs / cleanup backlog

1. `backend/src/modules/insights.js`: check for leftover unused imports before editing.
2. No automated test for opname, waste, member login by an existing user; change PIN, sessions, analytics, settings are now covered.
3. No automated UI tests; the frontend is checked with a scripted browser walkthrough and screenshots.
4. Rate limit uses socket IP; behind a proxy all clients may share one bucket.
5. API validation messages are Indonesian only (documented limitation).
6. Dev seed still has only three days of sales; historical demo data for richer charts is added only in tests (not in the seed).

## Next unfinished tasks

1. Create the PR from `development/umkm-os-build` to the default branch when GitHub credentials/UI are available (never merge without approval).
2. Localize API error messages with error codes (see INTERNATIONALIZATION_GUIDE.md).
3. Add tests for opname, waste, and member login by an existing user.
4. Then Phase 3 item 1 (receipt OCR adapter with a labeled dev stub and a confirmation step). See [PRODUCT/ROADMAP.md](PRODUCT/ROADMAP.md).
