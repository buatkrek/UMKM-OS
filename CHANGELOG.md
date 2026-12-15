# Changelog

All notable changes to UMKM OS. Format follows Keep a Changelog; versions use SemVer.

## [0.2.0] — 2026-12-15 (session 4)

### Changed

- **Architecture:** split the monolith into top-level `backend/` and `frontend/`. Backend code moved with `git mv` from `apps/backend/`; the database moved to `backend/data/umkm-os.db` (untracked, preserved). The old monolithic client is archived at `docs/archive/frontend-app-v0.1.js`.
- Backend is now layered: `config/`, `middleware/` (security, auth, rate limit, static files), `repositories/`, `services/`, `controllers/`; existing `modules/` kept; `modules/reports.js` is route-only.
- Backend serves `frontend/` as static files by default (`FRONTEND_DIR`, `SERVE_FRONTEND=0` to disable).
- Frontend rewritten from one `app.js` into ES modules: `src/main.js`, `state.js`, `shell.js`, `navigation.js`, `pages/`, `components/`, `services/`, `i18n/`.
- `styles.css` rewritten around semantic tokens with a dark theme (`:root[data-theme="dark"]`); new components for the profile menu, settings, analytics charts, comparison bars, and dense charts.
- Insight cards now carry `code`, `params`, `action_code`, and `data_refs`; the UI renders localized text and falls back to the API text. Copilot accepts `lang` (`id`/`en`).
- `/v1/auth/me` now returns `email`, `avatar`, and `preferences`; `/v1/business` returns `currency`.
- `/v1/auth/change-pin` now revokes other sessions, writes an audit entry, and returns `{ revoked }`.
- Dev scripts, `.env.example`, and documentation paths updated for `backend/` and `frontend/`.

### Added

- **Financial analytics**
  - `GET /v1/analytics/report` (owner): periods `day`, `week`, `month`, `quarter`, `year`, `custom`; comparisons `previous`, `year_ago`, `custom`; returns summary, comparison summary, changes, by-day rows, monthly comparison, best/worst day, top products, expenses by category, insight cards, period metadata.
  - `GET /v1/analytics/summary?from&to` (owner): metrics for any explicit range up to 366 days.
  - Fair comparison rules: complete periods compare with complete previous periods; an in-progress period compares with the same elapsed days of the comparison period; `year_ago` uses −364 days for weeks and date clamping.
  - Formulas use revenue from completed sales (after discount, unpaid included and shown separately), COGS from the historical `hpp_snapshot`, recorded expenses, and exclude voided sales/expenses.
  - Analytics UI tab (Laporan → Analitik): period/date/comparison filters, custom A vs B, hero net profit, 8 metric cards, extra details, comparison bars + change badges, daily trend chart, monthly comparison chart, best/worst day cards, daily breakdown table, top products, insight cards, formula note.
  - `services/periods.js`, `services/analyticsService.js`, `services/analyticsInsights.js`, `repositories/analyticsRepository.js`, `controllers/analyticsController.js`.
  - Tests: `backend/tests/analytics.test.js`.
- **Profile and settings**
  - Migration v2 `profile_settings_analytics_indexes`: `users.email`, `users.avatar`, `users.updated_at`, `businesses.currency` (IDR only), `user_settings` table (theme, language, date_format, number_format, default_period), indexes.
  - `GET/PATCH /v1/profile`: name, email (optional, unique), avatar preset (`brand`, `amber`, `blue`, `rose`, `violet`, `slate`), account info.
  - `GET/PATCH /v1/settings`: theme (`light`/`dark`/`system`), language (`id`/`en`), date format, number format, default report period; validated, per-user, audited.
  - `GET /v1/auth/sessions`, `POST /v1/auth/sessions/revoke-others`.
  - Settings screen with five sections (profile, appearance, language, business, security) and a top-bar profile menu.
  - Theme light/dark/system applied via `data-theme` tokens with live system-theme tracking and instant switching; preferences cached in `localStorage` for first paint and synced to the account.
  - Full Indonesian and English dictionaries (~620 keys each) with `id` default and `en`; date, number, month, and insight formatting localized; money stays IDR.
  - Frontend dev server `frontend/serve.js` (static + `/v1` proxy, zero dependencies); `frontend/package.json`.
  - Tests: `backend/tests/settings.test.js`, `frontend/tests/i18n.test.js`.
- Screenshots for login, home, summary, analytics, appearance, language, profile, and security in light/dark and ID/EN under `docs/screenshots/`.
- Required documentation set with exact names: `README.md`, `docs/GETTING_STARTED.md`, `docs/PROJECT_STRUCTURE.md`, `docs/FRONTEND_GUIDE.md`, `docs/BACKEND_GUIDE.md`, `docs/API_DOCUMENTATION.md`, `docs/DATABASE_GUIDE.md`, `docs/FINANCIAL_ANALYTICS.md`, `docs/USER_SETTINGS_GUIDE.md`, `docs/INTERNATIONALIZATION_GUIDE.md`, `docs/SECURITY_GUIDE.md`, `docs/VERSIONS_AND_DEPENDENCIES.md`, `docs/TROUBLESHOOTING.md`, `docs/DEPLOYMENT_GUIDE.md`, `CHANGELOG.md`.
- Archived superseded v0.1 docs in `docs/archive/` (`API_GUIDE.md`, `CODEBASE_GUIDE.md`, `DEPLOYMENT.md`).

### Fixed

- Analytics trend chart for long ranges (>62 days) now renders visible daily revenue bars instead of collapsing paired bars to zero width.
- Frontend settings section tabs wrap on narrow screens instead of cutting off.
- Missing `icon()` export used by all pages (`components/icons.js`).

### Security

- New endpoints enforce owner role for analytics and business edits; profile/settings/sessions are scoped to the signed-in user.
- Settings input is validated against allow-lists; unknown keys are rejected with 400.
- Profile, settings, and session-revocation actions write audit entries.
- Theme/language cache holds no secrets.

### Tests

- Backend: 33 tests, 33 pass (`cd backend && npm test`).
- Frontend: 4 tests, 4 pass (`cd frontend && npm test`).
- Browser walkthrough (390 px, plus 320 and 1024 overflow checks): login, home, products, sale, report, analytics filters/comparisons/custom range, settings sections, theme light/dark persistence after reload, language ID/EN persistence, profile menu, closing page; no page errors.

### Known limitations

- API validation/error messages are Indonesian only.
- Currency is IDR only; avatars are presets (no photo upload); email is not verified.
- No Flutter app, offline sync, OCR/voice/LLM providers, PDF export, billing, automated backups, or HTTPS yet.
- PR creation from the build environment was blocked (no GitHub CLI or token); compare link reported in the session summary.

## [0.1.1] — 2026-12-15 (session 3)

### Changed

- UI/UX redesign of the whole web client (`apps/backend/public`). No API, database, or business logic changed.
- New design system in `styles.css`: color tokens, type scale, spacing, radii, buttons, forms, cards, badges, toasts; mobile-first with 320 px to desktop checks.
- Navigation: top bar with brand mark, 5-tab bottom nav with icons and a raised center "Catat" button; mobile-first layout up to 720 px content width.
- Beranda: green profit hero with vs-yesterday chip, quick actions (Jual, Pengeluaran, Tutup Buku), 4 stat cards, low-stock and expiring lists, recent transactions with payment icons.
- Catat: 4 compact tabs that fit a 360 px screen; product tiles with in-cart quantity badge; discount updates the total live; payment method as pill choices; styled receipt state.
- Produk: menu cards with price, HPP, margin, badges; restyled inline edit, recipe editor, ingredient and purchase forms.
- Laporan: daily sales bar chart (7/30 days), ranked profit bars, expense share bars, simulator result with profit change, CSV buttons with icons, Copilot quick-question chips.
- Usaha: cash statement for closing, closing history, settings, staff list with avatar, collapsible add-cashier and change-PIN forms.
- Loading skeletons, retry-able error cards, and consistent empty states.
- Sale save no longer re-renders the view twice.

### Added

- Inline SVG icon set (no new dependencies, no external fonts or images).
- Screenshots under `docs/screenshots/` (8 PNG files).

## [0.1.0] — 2026-12-15

First working build. Branch `development/umkm-os-build`.

### Added

- Backend modular monolith on Node.js 24 with built-in SQLite (`node:sqlite`), zero npm dependencies.
- Migration v1: users, businesses, members, outlets, sessions, categories, products, recipes, recipe items, transactions, transaction items, expenses, inventory movements, daily closings, audit logs, schema migrations.
- Auth: register, login (phone + PIN, scrypt), logout, change PIN, opaque revocable bearer tokens (30-day expiry), login/register rate limits.
- Business onboarding and settings (timezone WIB/WITA/WIT, day-start hour, cash tolerance), default outlet and categories.
- Staff accounts: owner adds cashier; role checks on every route.
- Catalog: products, ingredients, categories, archive, recipe editor endpoint with HPP, yield, waste, and unit conversion.
- Sales: cart items, discount, cash/QRIS/transfer/other/unpaid, change, receipt number per day, `client_id` idempotency, HPP and price snapshots, automatic stock deduction, same-day owner void with reversal.
- Expenses with category and paid-from (till/other); owner void.
- Inventory ledger: purchases (unit conversion, cost update, expiry lot), opname, waste, balances, low stock, expiring lots.
- Daily closing: preview expected cash, counted cash, difference, required note, day lock, history.
- Reports: summary, top products, daily breakdown, expenses by category, CSV export; dashboard.
- Rule-based insights, Copilot Q&A (Indonesian), Business Simulator with break-even, Dead Stock list, Guardian alerts, insight feedback log.
- Mobile-first web client in Indonesian: auth, onboarding, Beranda, Catat (Jual, Pengeluaran, Bahan Masuk, Opname), Produk (products, ingredients, recipes), Laporan (reports, CSV, insights, dead stock, Copilot, simulator), Usaha (closing, history, settings, staff, PIN).
- Automated tests: 22 (`npm test`), 22 passing.
- Documentation: product, technical, security docs; root README, guides, status, decision log, troubleshooting, deployment.
- Dev seed script with sample warung data.

### Security

- Security headers with strict CSP; request body limit 100 KB; parameterized SQL; input validation; business isolation from session; safe error messages.

### Known limitations

- Flutter Android app, offline sync, OTP, OCR, voice, LLM, PDF, billing, multi-outlet UI, ecosystem features: not built.
- No HTTPS/reverse proxy config, no automated backups, SQLite not encrypted at rest.

## [0.1.0-docs] — 2026-12-15

### Added

- 12 blueprint docs under `docs/` (product plan, 23 deliverables).
- Phase 1 research kit under `docs/phase-1/`: 30-interview guide, one-week diary study, competitor teardown checklist, prototype test script, pricing test plan.

## [0.0.0] — initial

- Repository created with `README.md` (`# UMKM-OS`) and MIT `LICENSE` (Copyright 2026 buatkrek).
