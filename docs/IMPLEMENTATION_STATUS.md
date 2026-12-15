# IMPLEMENTATION STATUS

**Last updated:** 2026-12-15 (session 3). **Branch:** `development/umkm-os-build`.
Statuses: NOT STARTED, IN PROGRESS, IMPLEMENTED, TESTED, BLOCKED, DEFERRED.
`TESTED` = the relevant automated tests passed (`npm test`: 22/22 on 2026-12-15) and, where noted, the flow was checked in a real browser.

## Core platform

| Feature | Status | Source | Tests | Notes / remaining |
|---|---|---|---|---|
| Modular monolith server, routing, static client | TESTED | `src/server.js`, `src/http.js` | api.test.js (health, static 200 via curl) | Security headers, CSP, 100 KB body limit |
| Migrations + SQLite | TESTED | `src/db.js`, `src/migrations.js`, `src/migrate.js` | used by all API tests | Migration v1 only; additive rule |
| Dev seed | IMPLEMENTED | `src/seed.js` | manual run | Refuses non-empty DB |
| Register / login / logout / change PIN | TESTED | `src/modules/auth.js`, `src/lib/crypto.js` | api.test.js, hpp.test.js | PIN only; no OTP |
| Rate limits | IMPLEMENTED | `src/http.js` | not unit-tested | In-memory; 15 login / 5 min |
| Business onboarding + settings | TESTED | `src/modules/auth.js` | api.test.js | Timezone, day start, cash tolerance |
| Roles owner/cashier + staff add | TESTED | `src/modules/auth.js` | RBAC test | Cashier cannot see reports, insights, members, voids, product edits |
| Business data isolation | TESTED | all modules | isolation test | |
| Audit log | TESTED | `src/db.js` + modules | audit count checked on void | Append-only; no read endpoint yet |
| Products + categories + archive | TESTED | `src/modules/catalog.js` | catalog test | Product form uses `PATCH` |
| Ingredients + unit conversion | TESTED | `catalog.js`, `lib/hpp.js` | unit + API tests | Units: mass g/kg, volume ml/l, count units |
| Recipes, yield, waste, HPP | TESTED | `catalog.js`, `lib/hpp.js` | hpp.test.js + API | Zero yield/missing price handled; 0-cost ingredient allowed |
| HPP recompute on purchase | TESTED | `inventory.js`, `catalog.js` | API test (6325 after price change) | Uses last unit cost |
| Sales (cash/QRIS/transfer/other/unpaid), discount, change | TESTED | `src/modules/sales.js` | API tests | HPP + price snapshot; `client_id` idempotency |
| Sale void + stock reversal | TESTED | `src/modules/sales.js` | API test | Owner only, same open day, reason, 409 on second void |
| Expenses (till/other) + void | TESTED | `src/modules/expenses.js` | API tests | Void owner only, same open day |
| Stock purchases, expiry lots, opname, waste | TESTED (purchases, opname rules via code) | `src/modules/inventory.js` | purchases tested | Opname/waste routes not covered by tests yet |
| Automatic inventory deduction | TESTED | `sales.js`, `lib/stock.js` | API tests (kopi 970, air 47) | Unique index blocks double deduction |
| Low stock + expiring lists | IMPLEMENTED | `lib/stock.js`, `reports.js` | via dashboard/copilot test | |
| Daily closing preview + close + history + day lock | TESTED | `src/modules/closing.js` | API test | Note required for any difference; lock tested |
| Dashboard | TESTED | `src/modules/reports.js` | API test | |
| Reports summary, top products, by day, expenses by category | TESTED | `src/modules/reports.js` | API test | Estimated profit labelled |
| CSV export | TESTED | `src/modules/reports.js` | API test | sales/expenses/products |
| Insights (rule-based cards) | TESTED | `src/modules/insights.js` | API test | 7 rules; no LLM |
| Copilot Q&A (rule-based) | TESTED | `src/modules/insights.js` | API test | Indonesian intents: profit, products, expenses, stock, pricing |
| Business Simulator + break-even | TESTED | `src/modules/insights.js` | API test | Fixed costs = recorded expenses |
| Dead Stock Rescue | IMPLEMENTED | `src/modules/insights.js` | API smoke test | Lists slow products, expiring lots, slow ingredients, text suggestions. No recommendation tracking/outcome |
| Smart Business Guardian | IMPLEMENTED | `src/modules/insights.js` | API test (insight cards) | Cash difference > tolerance, unusual expense; neutral wording. No employee-level checks |
| Feedback on insights | TESTED | `src/modules/insights.js` | API test | Stored in audit log only |
| Web client (Indonesian, mobile-first) | IMPLEMENTED, browser-checked | `apps/backend/public/` | Playwright check on 2026-12-15: login, sale, expense, report, copilot, simulator, recipe editor, closing preview, 320/360/390/1024 px overflow check | No UI automation tests in repo |
| UI/UX redesign + design system (session 3) | IMPLEMENTED, browser-checked | `public/styles.css`, `public/index.html`, `public/app.js` | Browser check on 2026-12-15: sale with discount + cash change, receipt, expense, tabs, product/recipe forms, reports chart, Copilot, simulator, closing preview; no page errors; no horizontal overflow at 320, 360, 390, 1024 px | Screenshots in `docs/screenshots/`. No automated UI tests |

## Not started

| Feature | Status | Why / dependency |
|---|---|---|
| Flutter Android app | NOT STARTED | No Flutter/Dart/Java/Android SDK in the environment |
| Offline-first local DB + sync (`/sync/push`, `/sync/pull`) | NOT STARTED | Needs the mobile client; outbox design in blueprint |
| Receipt OCR, voice input | NOT STARTED | Needs provider choice and credentials |
| LLM wording for insights/Copilot | NOT STARTED | Needs provider and consent |
| SMS/WhatsApp OTP | NOT STARTED | Needs paid provider |
| PDF export, share image | NOT STARTED | — |
| Subscription billing / plan limits | NOT STARTED | Pricing test first |
| Multi-outlet UI | DEFERRED | Data model supports outlets; one default outlet |
| Employees, suppliers, purchase orders | NOT STARTED | Phase 4 |
| Collective Purchasing, Business Passport, Surplus Stock Exchange | DEFERRED | Phase 5; needs user base and definitions |
| Automated backup, CI, monitoring | NOT STARTED | Deployment phase |
| HTTPS / production deployment | NOT STARTED | Needs hosting account and domain |
| OpenAPI file | NOT STARTED | Markdown spec exists |

## Known bugs / cleanup backlog

1. `src/modules/insights.js` has two unused imports suppressed with `void`; remove.
2. No automated test for opname, waste, change-PIN, member login by an existing user.
3. No automated UI tests; the web client is checked by hand in a browser.
4. Rate limit uses socket IP; behind a proxy all clients may share one bucket.
5. Demo seed DB is local only (`apps/backend/data/`, ignored).

## Next unfinished task

Add opname, waste, and change-PIN tests, then start Phase 3 item 1 (receipt OCR adapter with a labeled dev stub and a confirmation step). See `docs/ROADMAP` section in [PRODUCT/ROADMAP.md](PRODUCT/ROADMAP.md).
