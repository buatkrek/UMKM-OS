# UMKM-OS

UMKM OS is a mobile-first business operating system for Indonesian culinary UMKM (warung, resto, coffee shop, catering, bakery, home food, beverage, small snack producers).

Core promise: **understand your real business condition, reduce unnecessary losses, and know what to do next.**

Current version: **v0.2.0** — separate frontend and backend, financial analytics with fair period comparisons, user profile and settings (light/dark/system theme, Indonesian/English, business preferences, security), Indonesian + English UI.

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
- **frontend/**: static files, ES modules, no build step, no framework. `frontend/serve.js` is an optional dev server that proxies `/v1` to the API.
- Stack details: [docs/VERSIONS_AND_DEPENDENCIES.md](docs/VERSIONS_AND_DEPENDENCIES.md). Structure: [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md).

## Repository structure

```
backend/       API: src/{config,middleware,repositories,services,controllers,modules,lib}, tests/, data/ (ignored)
frontend/      SPA: index.html, styles.css, serve.js, src/{pages,components,services,i18n}, tests/
docs/          blueprint, guides, screenshots/, archive/
scripts/       dev.sh, test.sh, backup.sh
```

## Prerequisites

Node.js 24 (minimum 22.5 for `node:sqlite`). Nothing else. Verified: Node v24.22.1, npm 11.19.1, SQLite 3.53.4.

## Install and run locally

```bash
cd backend
npm run migrate     # create/upgrade backend/data/umkm-os.db (migrations v1 + v2)
npm run seed        # optional demo data: phone 081234567890, PIN 1234
npm start           # http://localhost:3000 (API + frontend)
```

Optional separate frontend server (proxies `/v1`):

```bash
cd frontend
npm start           # http://localhost:5173, API_ORIGIN default http://127.0.0.1:3000
```

No `npm install` is needed (no dependencies). Environment variables: `PORT`, `HOST`, `DB_PATH`, `FRONTEND_DIR`, `SERVE_FRONTEND`, `SESSION_TTL_HOURS`, `MAX_BODY_BYTES`; frontend dev server: `FRONTEND_PORT`, `FRONTEND_HOST`, `API_ORIGIN`; see [.env.example](.env.example).

PowerShell: `$env:PORT="3000"; npm start`.

## Run tests

```bash
cd backend && npm test        # 33 tests: unit + API + analytics + settings
cd frontend && npm test       # 4 tests: i18n key parity, used keys, insight codes
```

Result on 2026-12-15 (session 4): backend **33 tests, 33 pass**; frontend **4 tests, 4 pass**. UI flows were checked in a browser (login, home, sale, products, report, analytics, settings, theme/language persistence, closing, profile menu) with no page errors and no horizontal overflow at 320, 360, 390, 1024 px.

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
- Status and decisions: [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md), [docs/PROJECT_DECISION_LOG.md](docs/PROJECT_DECISION_LOG.md)
- Version history: [CHANGELOG.md](CHANGELOG.md) · Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) · License: [LICENSE](LICENSE) (MIT, existing)
- Superseded v0.1 guides are kept in [docs/archive/](docs/archive/).

## Known limitations

- No Flutter Android app yet. The frontend is a mobile-first web app; offline data sync is not built.
- No SMS OTP, receipt OCR, voice input, LLM wording, PDF export, billing, or live QRIS payment.
- Frontend stores the session token in `localStorage`; rate limits are in memory and keyed on socket IP.
- API validation/error messages are Indonesian only; insight and Copilot text are localized in the UI.
- Currency is IDR only (no conversion). Avatars are color presets (no photo upload). Email is not verified.
- SQLite file is not encrypted at rest; backups are manual; HTTPS is not configured.
- Day lock: no reopen flow yet. Same-day voids are owner-only and require an open day.
- The app sends `X-Frame-Options: DENY` / `frame-ancestors 'none'`; open it directly, not inside an iframe.
