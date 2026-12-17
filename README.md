# UMKM-OS

UMKM OS is a mobile-first business operating system for Indonesian culinary UMKM (warung, resto, coffee shop, catering, bakery, home food, beverage, small snack producers).

Core promise: **understand your real business condition, reduce unnecessary losses, and know what to do next.**

Current version: **v0.3.0** (2026-12-17) — v0.2.1 plus Analytics Excel export, an isolated 3-year demo environment, Google Sign-In/Sign-Up, Copilot historical analysis, an audit log viewer, onboarding checklist, and backup/restore scripts. See [CHANGELOG.md](CHANGELOG.md) and [docs/DEVELOPMENT/FEATURE_AUDIT.md](docs/DEVELOPMENT/FEATURE_AUDIT.md).

## Main features

**Business operations (v0.1, kept)**

- Login with phone + PIN; owner and cashier roles; business setup.
- Products, categories, ingredients, recipes; HPP = (ingredient cost × (1 + waste%)) ÷ yield; margin per product.
- Fast sales entry: discount, cash (with change), QRIS recorded, transfer, other, unpaid; HPP and price snapshot per sale line; void with stock reversal.
- Expenses with category and paid-from (drawer or other source).
- Stock ledger: purchases with unit conversion and expiry lots, automatic recipe deduction on sale, stock opname, waste, low-stock and expiry alerts.
- Daily closing: expected cash from opening + cash sales − cash expenses, counted cash, difference, required note, day lock, history.
- Reports: 7/30-day summary, top products, expenses by category, cash flow, CSV export.
- Rule-based insights, Copilot Q&A, Business Simulator with break-even, Dead Stock list, Guardian alerts (the database computes; no LLM is connected).
- Audit log on sensitive actions.

**Financial analytics (v0.2, new)**

- Period selector: daily, weekly, monthly, quarterly, yearly, custom (up to 366 days).
- Fair comparisons: previous period, same period last year, or custom A vs B. An incomplete current period is compared with the same elapsed days of the comparison period, never with a full period.
- Metrics: revenue, COGS (historical HPP snapshot), gross profit, operating expenses, net profit, net margin, transactions, average per transaction, discounts, cash revenue, unpaid revenue, items sold, voided count.
- Trend chart (daily revenue + net profit), monthly comparison chart, best/worst day, daily breakdown table, top products, expenses by category, analytics insight cards, formula note.
- Excludes voided sales and voided expenses everywhere; unpaid sales are included in revenue and shown separately.
- New APIs: `GET /v1/analytics/report`, `GET /v1/analytics/summary`.

**Profile and settings (v0.2, new)**

- Profile: display name, email (optional), avatar color presets, account info.
- Appearance: light, dark, or follow system theme; date format; number format. Applies instantly without reload.
- Language: Bahasa Indonesia (default) and English; saved per user on the server and cached locally for first paint.
- Business preferences (owner): name, phone, address, time zone, day start hour, cash tolerance, currency (IDR only), default report period.
- Security: change PIN (signs out other sessions), active session list, revoke other sessions, logout.
- New APIs: `GET/PATCH /v1/profile`, `GET/PATCH /v1/settings`, `GET /v1/auth/sessions`, `POST /v1/auth/sessions/revoke-others`.

**Audit fixes and additions (v0.2.1, new)**

- Settings repairs: Profile save, Business save, and Change PIN now work in the browser (the `$ is not defined` bug is fixed). A wrong old PIN shows an inline error and keeps the session. Theme, date format, language, and default report period apply immediately. Logout clears cart and loaded data.
- New frontends for existing APIs: **Buang / waste** form on each ingredient (Produk → Bahan), **recent expenses with owner void** (Catat → Pengeluaran), and **search** on Produk & Bahan (live filter, count, empty state).
- Refreshed design system: warm paper background, deep forest-green panels, solid profit hero with original brand watermark, 16 px cards, keyboard skip link, touch targets ≥ 40 px. At ≥1000 px the bottom navigation becomes a left rail and pages use task-specific two-column layouts.
- Original assets: brand mark (open ledger with rising bars), app icon SVG + PNG (192, 512), apple-touch icon, empty-state illustration, documented in `frontend/assets/README.md`.
- Not in this version: Excel/PDF import-export, Data Center, customers, suppliers, receivables/payables, invoices, LLM Copilot. Full list in the feature audit.

**Session 6 additions (v0.3.0)**

- **Analytics → Export Excel:** owner-only `.xlsx` workbook built by the backend for the exact filters on screen (period, date, comparison). Seven sheets (Executive Summary, Daily Breakdown, Transactions, Sales Items, Expenses, Product Performance, Period Comparison), empty sheets omitted, IDR/date/percent formats, bold totals, frozen headers, autofilters, historical HPP snapshots. Docs: [docs/FEATURES/ANALYTICS_EXCEL_EXPORT.md](docs/FEATURES/ANALYTICS_EXCEL_EXPORT.md).
- **Demo environment — Kedai Rasa Nusantara:** isolated business with 2024-01-01 → 2026-12-17 data. **Coba Demo / Try Demo** on the login screen (or phone `080000000001`, PIN `1234`), **DEMO** badge in the top bar, **Usaha → Reset data demo** (demo owner only, reproducible, never touches real data). Data covers products, ingredients, recipes, purchases, sales, items, expenses, movements, opname, waste, closings, audit rows. Docs: [docs/FEATURES/DEMO_ENVIRONMENT.md](docs/FEATURES/DEMO_ENVIRONMENT.md).
- **Google Sign-In / Sign-Up:** "Continue with Google" on login and registration, secure OAuth 2.0 / OIDC code flow with state + cookie protection, backend token verification, no auto-merge by email, link/unlink from Settings → Keamanan. **Needs Google Cloud credentials** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, optional `APP_ORIGIN`); without them the button is hidden. Setup guide: [docs/FEATURES/GOOGLE_SIGN_IN.md](docs/FEATURES/GOOGLE_SIGN_IN.md).
- **Copilot historical analysis** (rule-based, existing Copilot kept): year-to-year and year-to-date comparisons, best profit month, ingredient cost increases, declining products, recommendations; answers use actual authorized business data and state limits; new suggestion chips in Laporan.
- **Maturity:** audit log viewer (owner only, read-only) in Usaha → Riwayat aktivitas; backend RBAC matrix; onboarding checklist on Home for owners; `scripts/backup.sh`, `scripts/restore.sh`, `scripts/db-check.mjs`; migration v3. Docs: [docs/FEATURES/AUDIT_LOG_AND_BACKUP.md](docs/FEATURES/AUDIT_LOG_AND_BACKUP.md).

## Screenshots (mobile, 390 px)

| Sign in (ID, light) | Home (ID, light) | Analytics (ID, light) |
|---|---|---|
| ![Sign in](docs/screenshots/09-login-terang-id.png) | ![Home](docs/screenshots/10-beranda-terang-id.png) | ![Analytics](docs/screenshots/12-analitik-terang-id.png) |

| Appearance (ID, light) | Appearance (ID, dark) | Language (EN, dark) |
|---|---|---|
| ![Appearance light](docs/screenshots/13-pengaturan-tampilan-terang-id.png) | ![Appearance dark](docs/screenshots/14-pengaturan-tampilan-gelap-id.png) | ![Language EN](docs/screenshots/15-pengaturan-bahasa-gelap-en.png) |

| Analytics (EN, dark) | Home (EN, dark) | Security (EN, dark) |
|---|---|---|
| ![Analytics dark EN](docs/screenshots/16-analitik-gelap-en.png) | ![Home dark EN](docs/screenshots/19-beranda-gelap-en.png) | ![Security](docs/screenshots/18-keamanan-gelap-en.png) |

More screens (sale, receipt, products, recipe, summary report, closing, profile) are in [docs/screenshots/](docs/screenshots/).

### Audit after-redesign screenshots (2026-12-17)

| Home (1440 px) | Analytics (1440 px) | Products (1440 px) |
|---|---|---|
| ![Home desktop](docs/screenshots/audit/after/09-home-desktop.png) | ![Analytics desktop](docs/screenshots/audit/after/11-analytics-desktop.png) | ![Products desktop](docs/screenshots/audit/after/12-produk-desktop.png) |

| Home (dark, EN, 1440 px) | Analytics (dark, 1440 px) | Small phone (320 px) |
|---|---|---|
| ![Home dark EN](docs/screenshots/audit/after/32-home-dark-en-desktop.png) | ![Analytics dark](docs/screenshots/audit/after/31-analytics-dark-desktop.png) | ![Home 320](docs/screenshots/audit/after/27-home-320.png) |

Before-and-after pairs are in `docs/screenshots/audit/before/` and `docs/screenshots/audit/after/`.

## Architecture summary

Two independent folders, one origin in deployment:

```
frontend/  (browser SPA: ES modules, zero deps)
   │  JSON /v1
   ▼
backend/   node:http router → controllers/ → modules/ → services/ → repositories/ → SQLite (node:sqlite)
   │
   └── serves frontend/ as static files (default; SERVE_FRONTEND=0 to disable)
```

- **backend/**: Node.js 24 ESM, `node:sqlite`, `node:http`, `node:crypto`, `node:test`. Layered: config, middleware, controllers, modules, services, repositories.
- **frontend/**: static files, ES modules, no build step, no framework. `frontend/serve.js` is an optional dev server that proxies `/v1` to the API. Original icons and brand assets live in `frontend/assets/`.
- Stack details: [docs/VERSIONS_AND_DEPENDENCIES.md](docs/VERSIONS_AND_DEPENDENCIES.md). Structure: [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md).

## Repository structure

```
backend/       API: src/{config,middleware,repositories,services,controllers,modules,lib}, tests/, data/ (ignored)
frontend/      SPA: index.html, styles.css, serve.js, assets/, src/{pages,components,services,i18n}, tests/
docs/          blueprint, guides, DEVELOPMENT/, TECHNICAL/, FEATURES/, SECURITY/, screenshots/, archive/
scripts/       dev.sh, test.sh, backup.sh, restore.sh, db-check.mjs, make-icons.py
```

## Prerequisites

Node.js 24 (minimum 22.5 for `node:sqlite`). Nothing else. Verified: Node v24.22.1, npm 11.19.1, SQLite 3.53.4.

## Install and run locally

```bash
cd backend
npm run migrate     # create/upgrade backend/data/umkm-os.db (migrations v1 + v2)
npm run seed        # optional small dev seed: phone 081234567890, PIN 1234 (Warung Bu Sari)
npm run seed:demo   # optional isolated 3-year demo: Kedai Rasa Nusantara, phone 080000000001, PIN 1234
npm run demo:reset  # rebuild only the demo dataset (never real data)
npm start           # http://localhost:3000 (API + frontend)
```

Optional separate frontend server (proxies `/v1`):

```bash
cd frontend
npm start           # http://localhost:5173, API_ORIGIN default http://127.0.0.1:3000
```

No `npm install` is needed (no dependencies). Environment variables: `PORT`, `HOST`, `DB_PATH`, `FRONTEND_DIR`, `SERVE_FRONTEND`, `SESSION_TTL_HOURS`, `MAX_BODY_BYTES`; Google sign-in (optional): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `APP_ORIGIN`; backup scripts: `DB_PATH`, `BACKUP_DIR`; frontend dev server: `FRONTEND_PORT`, `FRONTEND_HOST`, `API_ORIGIN`; see [.env.example](.env.example).

Backup and restore (server shell only): `scripts/backup.sh` and `scripts/restore.sh [archive|--latest]`; details in [docs/SECURITY/BACKUP_AND_RECOVERY.md](docs/SECURITY/BACKUP_AND_RECOVERY.md).

PowerShell: `$env:PORT="3000"; npm start`.

## Run tests

```bash
cd backend && npm test        # 57 tests: unit + API + analytics + settings + operations + Excel export + demo + Google auth + audit/RBAC/onboarding
cd frontend && npm test       # 4 tests: i18n key parity, used keys, insight codes
```

Result on 2026-12-17 (session 6): backend **57 tests, 57 pass**; frontend **4 tests, 4 pass**. Browser flows were checked with Playwright on the running app: Try Demo + DEMO badge, Analytics Excel export download (workbook validated; figures equal to the screen), audit log and filter, onboarding checklist, demo reset, Copilot historical answers, Google error redirects, 375/768/1280 px — no page errors, no horizontal overflow. Google live sign-in requires credentials and was not tested against Google. Details in [docs/DEVELOPMENT/FEATURE_AUDIT.md](docs/DEVELOPMENT/FEATURE_AUDIT.md).

## Build

No build step. The backend runs the source and serves `frontend/` (or the frontend is hosted as static files).

## Documentation index

- Start here: [docs/README.md](docs/README.md)
- Getting started: [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)
- Structure: [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md)
- Frontend: [docs/FRONTEND_GUIDE.md](docs/FRONTEND_GUIDE.md) · Backend: [docs/BACKEND_GUIDE.md](docs/BACKEND_GUIDE.md)
- API: [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
- Database: [docs/DATABASE_GUIDE.md](docs/DATABASE_GUIDE.md)
- Financial analytics: [docs/FINANCIAL_ANALYTICS.md](docs/FINANCIAL_ANALYTICS.md)
- User settings: [docs/USER_SETTINGS_GUIDE.md](docs/USER_SETTINGS_GUIDE.md)
- Internationalization: [docs/INTERNATIONALIZATION_GUIDE.md](docs/INTERNATIONALIZATION_GUIDE.md)
- Security: [docs/SECURITY_GUIDE.md](docs/SECURITY_GUIDE.md) and [FILE_SAFETY_POLICY](docs/SECURITY/FILE_SAFETY_POLICY.md)
- Deployment: [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md)
- Troubleshooting: [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- Versions: [docs/VERSIONS_AND_DEPENDENCIES.md](docs/VERSIONS_AND_DEPENDENCIES.md)
- Audit and development: [FEATURE_AUDIT.md](docs/DEVELOPMENT/FEATURE_AUDIT.md), [IMPLEMENTATION_STATUS.md](docs/DEVELOPMENT/IMPLEMENTATION_STATUS.md), [DEVELOPMENT_LOG.md](docs/DEVELOPMENT/DEVELOPMENT_LOG.md), [DECISION_LOG.md](docs/DEVELOPMENT/DECISION_LOG.md), [KNOWN_ISSUES.md](docs/DEVELOPMENT/KNOWN_ISSUES.md)
- Design: [DESIGN_SYSTEM.md](docs/TECHNICAL/DESIGN_SYSTEM.md), [FRONTEND_GUIDE.md](docs/TECHNICAL/FRONTEND_GUIDE.md), [BACKEND_GUIDE.md](docs/TECHNICAL/BACKEND_GUIDE.md), [PROJECT_STRUCTURE.md](docs/TECHNICAL/PROJECT_STRUCTURE.md)
- Settings and security (current): [FEATURES/USER_SETTINGS_GUIDE.md](docs/FEATURES/USER_SETTINGS_GUIDE.md), [SECURITY/SECURITY_GUIDE.md](docs/SECURITY/SECURITY_GUIDE.md)
- Status and decisions (session 4): [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md), [docs/PROJECT_DECISION_LOG.md](docs/PROJECT_DECISION_LOG.md)
- Version history: [CHANGELOG.md](CHANGELOG.md) · Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) · License: [LICENSE](LICENSE) (MIT, existing)
- Superseded v0.1 guides are kept in [docs/archive/](docs/archive/).

## Known limitations

- Not implemented yet: Excel `.xlsx` import/export, PDF reports, Data Center import validation, customers, suppliers, receivables settlement, payables, invoices/quotations, category manager UI, inventory movement history screen, multi-outlet UI. See [docs/DEVELOPMENT/KNOWN_ISSUES.md](docs/DEVELOPMENT/KNOWN_ISSUES.md).
- No Flutter Android app yet. The frontend is a mobile-first web app; offline data sync is not built.
- No SMS OTP, receipt OCR, voice input, LLM wording, PDF export, billing, or live QRIS payment.
- Frontend stores the session token in `localStorage`; rate limits are in memory and keyed on socket IP.
- API validation/error messages are Indonesian only; insight and Copilot text are localized in the UI.
- Currency is IDR only (no conversion). Avatars are color presets (no photo upload). Email is not verified.
- SQLite file is not encrypted at rest; backups are manual; HTTPS is not configured.
- Day lock: no reopen flow yet. Same-day voids are owner-only and require an open day.
- The app sends `X-Frame-Options: DENY` / `frame-ancestors 'none'`; open it directly, not inside an iframe.
