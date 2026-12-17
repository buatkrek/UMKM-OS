# Changelog

All notable changes to UMKM OS. Format follows Keep a Changelog; versions use SemVer.

## [0.3.0] — 2026-12-17 (session 6: Excel export, Google auth, demo environment, audit/RBAC/backup)

### Added

- **Analytics Excel export (owner only):** `GET /v1/analytics/export.xlsx` with the same filters as the Analytics screen (day, week, month, quarter, year, custom up to 366 days, previous / year-ago / custom comparison). Download card and **Export Excel** button on the Analytics page. Zero-dependency OOXML writer `backend/src/lib/xlsx.js`; workbook builder `backend/src/services/analyticsExport.js`. Sheets: Executive Summary, Daily Breakdown, Transactions, Sales Items, Expenses, Product Performance, Period Comparison — empty sheets are omitted; Period Comparison always shows "n/a" with a note when there is no comparison. IDR/date/percent formats, bold totals, frozen headers, autofilters, column widths, reporting period and export timestamp. Same backend calculations and historical HPP snapshots as the Analytics report. Filename `UMKM-OS-Analytics-<from>-to-<to>[-vs-<b.from>-to-<b.to>].xlsx`. Docs: `docs/FEATURES/ANALYTICS_EXCEL_EXPORT.md`.
- **Demo environment — Kedai Rasa Nusantara:** isolated business (`businesses.is_demo = 1`) with deterministic 2024-01-01 → 2026-12-17 data (seed 20241217): 8 products, 16 ingredients, 7 recipes, 9 categories, 16,300 transactions (8 voided), 27,063 line items, 1,296 purchases, 19,376 movements, 530 expenses, 1,081 daily closings, 97 waste, 452 opname, 402 audit rows. Growth story 166.5M → 217.7M → 256.9M revenue, weekend and Ramadan/seasonal patterns, rising ingredient costs, declining products, cash differences, no negative stock, historical HPP snapshots. `POST /v1/auth/demo` and **Coba Demo / Try Demo** on the login screen; **DEMO** badge in the top bar; **Usaha → Reset data demo** (`POST /v1/demo/reset`, demo owner only) reproduces identical counts and never touches real rows. CLI `npm run seed:demo` / `npm run demo:reset`, kept separate from migrations and `seed.js`. Docs: `docs/FEATURES/DEMO_ENVIRONMENT.md`.
- **Google Sign-In / Sign-Up (OAuth 2.0 Authorization Code + OpenID Connect):** backend `backend/src/services/googleAuth.js` + `backend/src/modules/googleAuthRoutes.js`; endpoints `/v1/auth/config`, `/v1/auth/google/start`, `/v1/auth/google/callback`, `/v1/auth/google/exchange`, `/v1/auth/google/link/start`, `/v1/auth/google/status`, `/v1/auth/google/unlink`. One-time hashed state with HttpOnly SameSite=Lax cookie, server-side code exchange, ID token verification (RS256 signature, JWKS cache with key rotation, issuer, audience, expiry, `email_verified`), one-time exchange code instead of a token in the URL, no automatic account merge by email, secure linking from Settings → Keamanan, Google-only accounts cannot unlink. **Continue with Google** on login and registration, hidden when credentials are absent. Env placeholders in `.env.example` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `APP_ORIGIN`). Docs: `docs/FEATURES/GOOGLE_SIGN_IN.md`. Requires Google Cloud credentials to go live.
- **Audit log viewer and API:** `GET /v1/audit-logs` (owner only, `limit`, `action`, `before` cursor). Usaha → **Riwayat aktivitas** card with filter and "load more". No update or delete endpoint. Docs: `docs/FEATURES/AUDIT_LOG_AND_BACKUP.md`.
- **Onboarding checklist:** `GET /v1/onboarding`, `POST /v1/onboarding/event`; Home shows **Langkah awal** (7 steps) for owners when incomplete and not demo; report view recorded on first Laporan/Analytics open; `onboarding_events` table.
- **Backup and restore:** `scripts/backup.sh` (validated archive, checksum, `history.log`, never overwrites), `scripts/restore.sh` (validation, checksum, confirmation, pre-restore safety backup, atomic replace), `scripts/db-check.mjs` (SQLite integrity + schema check). Operator shell only; no restore API.
- **Migration v3** (`google_auth_demo_environment`, additive): `users.google_sub/google_email/google_linked_at` + unique partial index, `businesses.is_demo`, tables `oauth_states`, `oauth_codes`, `onboarding_events`, indexes `idx_audit_business_action`, `idx_audit_business_created`, `idx_transactions_void_of`, `idx_movements_business_date`.
- **Copilot historical intents** (existing Copilot kept, not rebuilt): two-year comparison, year-to-date vs same period last year, best net-profit month, ingredient cost increases from purchases, declining products (period over period), recommendations (clearly labelled as suggestions), named-year periods for existing product/expense/profit intents; answers state their date ranges and limits; unknown questions say so. Suggested question chips added to Laporan.
- Frontend helpers: `S.authConfig`, Google return handling in `main.js` (exchange, linked, translated error toasts, URL cleanup), Google account card in Settings → Keamanan, demo reset card, audit card, onboarding checklist, export card; new `id`/`en` keys and CSS.

### Fixed

- `api()` now treats `401` from `/v1/auth/google/exchange` as a credential error (no false "session expired" logout path).
- Demo reset no longer fails on foreign keys to `businesses` (sessions reference the business row): reset deletes only demo child rows and updates the business row in place, keeping the demo user and sessions valid.

### Changed

- Backend and frontend package versions set to `0.3.0`; backend scripts `seed:demo`, `demo:reset` added; `.env.example` documents Google and backup variables.
- Notifications: evaluated; no separate notification center in this version (Home Guardian cards, stock check, Dead Stock list, and Copilot cover the same signals — see `docs/FEATURES/AUDIT_LOG_AND_BACKUP.md` §D).

### Tests

- Backend: **57 tests, 57 pass** (`cd backend && npm test`): original 36 + `export.test.js` (5) + `demo.test.js` (6) + `googleAuth.test.js` (8) + `maturity.test.js` (3) + existing analytics additions (total 57).
- Frontend: **4 tests, 4 pass** (`cd frontend && npm test`).
- Browser (Playwright) on the running dev server with the seeded demo: Try Demo, DEMO badge, onboarding checklist completion, audit card + filter, demo reset, Analytics export download (validated zip/XML and figures equal to the UI), English/Indonesian Copilot answers, error redirects, three viewport sizes — no page errors, no horizontal overflow. Google live login not tested (no credentials).

### Not included / needs external configuration

- Real Google OAuth round-trip needs Google Cloud credentials and registered redirect URIs.
- No CRM modules (customers, suppliers, receivables), no per-business restore, no notification inbox, no Excel import, no LLM.

## [0.2.1] — 2026-12-17 (session 5: audit, fixes, UI refresh)

### Fixed

- **Settings → Profil saya:** saving failed with `$ is not defined` because `settings.js` used `$()` without importing it. Fixed import; profile save now updates the top bar and persists.
- **Settings → Preferensi usaha (save):** same import bug; saving business name, phone, address, timezone, day start, tolerance, currency, and default period now works and persists.
- **Security → Ganti PIN:** the same bug, plus a wrong old PIN returned 401 and the API helper treated it as session expiry, logging the user out. `frontend/src/services/api.js` now treats `/v1/auth/login` and `/v1/auth/change-pin` 401s as credential errors (inline message, session kept). API contract unchanged.
- Top bar now refreshes immediately after profile, language, or date-format changes (`refreshChrome()` in `shell.js`, called from `main.js`).
- Changing the default report period applies to Analytics in the same session (no reload needed).
- Logout and session expiry clear cart, reports, loaded lists, and other account data (`resetSessionState()` in `state.js`).
- Profile menu fits a 320 px screen; filter chips are 40 px and choice pills 42 px tall.
- Home "Perlu perhatian" no longer repeats the today's profit card already shown in the hero.
- Currency in business preferences is a disabled read-only `IDR` field instead of a one-option select.
- English grammar for item counts and low-stock/expiring insight titles.

### Added

- **Produk → Bahan: "Buang / waste" form** on every ingredient card (`POST /v1/inventory/waste` already existed). Shows remaining stock after saving.
- **Catat → Pengeluaran: recent expenses list** (last 6) with an owner-only "Batalkan" action for today's recorded expenses (reason prompt; `POST /v1/expenses/:id/void`). Shows the "Dibatalkan" badge for voided rows.
- **Produk & Bahan search:** live client-side filter over loaded products/ingredients with `shown of total` count, empty state, and clear button.
- Original visual assets: `frontend/assets/logo-mark.svg`, `app-icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `empty-ledger.svg`, `README.md`; generator `scripts/make-icons.py` (pure Python, no dependencies). Wired into `favicon`, `apple-touch-icon`, and `manifest.webmanifest`.
- New icon `search` and `brand` in the existing inline SVG family; skip-to-content link; `.brand-kicker` above the business name.
- Backend test file `backend/tests/operations.test.js`: opname, waste, invalid waste input, cashier restrictions, expense list/void/report exclusion, adding an existing registered user as a cashier.
- Documentation tree: `docs/DEVELOPMENT/{FEATURE_AUDIT,IMPLEMENTATION_STATUS,DEVELOPMENT_LOG,DECISION_LOG,KNOWN_ISSUES}.md`, `docs/TECHNICAL/{DESIGN_SYSTEM,FRONTEND_GUIDE,BACKEND_GUIDE,PROJECT_STRUCTURE}.md`, `docs/FEATURES/USER_SETTINGS_GUIDE.md`, `docs/SECURITY/SECURITY_GUIDE.md`; audit screenshots under `docs/screenshots/audit/{before,after}/`.

### Changed

- **Design system refresh:** warm paper background and deep forest-green palette in light mode, warm-green dark theme; solid deep-green hero with a faint watermark of the brand glyph (gradient removed); 16 px cards and quieter elevation; refined type hierarchy; consistent focus states.
- **Desktop layout (≥1000 px):** bottom navigation becomes a 208 px left rail; Beranda, Analitik/Ringkasan, and Usaha use two-column task grids; Produk uses a two-column card grid; Catat and Settings keep a focused reading column. Mobile layout is unchanged below 1000 px.
- `frontend/index.html` top bar markup and brand mark; `frontend/src/pages/auth.js` uses the new brand glyph.
- Frontend and backend package versions set to `0.2.1`.

### Not included (documented in the feature audit)

- Excel `.xlsx` import/export, PDF reports, Data Center import validation, customers, suppliers, receivables settlement, payables, invoices/quotations, category manager UI, unarchive product, remove staff, inventory movement history screen, insight feedback buttons, LLM Copilot, API error localization, multi-outlet UI, offline mode, Flutter client.

### Tests

- Backend: **36 tests, 36 pass** (`cd backend && npm test`).
- Frontend: **4 tests, 4 pass** (`cd frontend && npm test`).
- Browser (Playwright): settings flows, persistence, theme/language, waste, expense void, search, analytics filters, simulator, Copilot, CSV, 320–1440 px, light/dark, ID/EN — no page errors, no overflow; financial figures cross-checked against SQLite.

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
