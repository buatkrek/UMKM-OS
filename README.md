# UMKM-OS

UMKM OS is a mobile-first business operating system for Indonesian culinary UMKM (warung, resto, coffee shop, catering, bakery, home food, beverage, small snack producers).

Core promise: **understand your real business condition, reduce unnecessary losses, and know what to do next.**

Current version: **v0.1.0** — working backend API + mobile-first web client (Indonesian, IDR, WIB/WITA/WIT).

## Main features (v0.1)

- Login with phone + PIN; owner and cashier roles; business setup.
- Products, categories, ingredients, recipes; HPP = (ingredient cost × (1 + waste%)) ÷ yield; margin per product.
- Fast sales entry: discount, cash (with change), QRIS recorded, transfer, other, unpaid; HPP and price snapshot per sale line; void with stock reversal.
- Expenses with category and paid-from (drawer or other source).
- Stock ledger: purchases with unit conversion and expiry lots, automatic recipe deduction on sale, stock opname, waste, low-stock and expiry alerts.
- Daily closing: expected cash from opening + cash sales − cash expenses, counted cash, difference, required note, day lock, history.
- Reports: 7/30-day summary, top products, expenses by category, cash flow, CSV export.
- Rule-based insights, Copilot Q&A in Indonesian, Business Simulator with break-even, Dead Stock list, Guardian alerts (cash difference, unusual expense) — the database computes, no LLM is connected.
- Audit log on sensitive actions.

## Screenshots (mobile, 390 px)

| Masuk | Beranda | Catat penjualan |
|---|---|---|
| ![Masuk](docs/screenshots/01-masuk.png) | ![Beranda](docs/screenshots/02-beranda.png) | ![Catat penjualan](docs/screenshots/03-jual.png) |

| Produk, resep | Laporan | Usaha, tutup buku |
|---|---|---|
| ![Resep](docs/screenshots/06-resep.png) | ![Laporan](docs/screenshots/07-laporan.png) | ![Usaha](docs/screenshots/08-usaha.png) |

See [docs/screenshots/](docs/screenshots/) for all screens (also `04-struk.png`, `05-produk.png`).

## Architecture summary

One Node.js 24 process (modular monolith) with a built-in SQLite database and a static single-page client served from the same origin.

```
Browser (public/app.js) --JSON /v1--> Node http.js router --> modules --> SQLite (node:sqlite)
```

Stack: Node.js 24 ESM JavaScript, `node:sqlite`, `node:http`, `node:crypto`, `node:test`. No npm dependencies. See [docs/TECHNICAL/ARCHITECTURE.md](docs/TECHNICAL/ARCHITECTURE.md).

## Repository structure

```
apps/backend/       API + web client + tests
  src/              server, router, db, migrations, lib/, modules/
  public/           index.html, app.js, styles.css, manifest.webmanifest
  tests/            hpp.test.js, api.test.js
docs/               blueprint, phase-1 kit, PRODUCT/, TECHNICAL/, SECURITY/, guides, screenshots/
scripts/            dev.sh, test.sh, backup.sh
```

## Prerequisites

Node.js 24 (minimum 22.5 for `node:sqlite`). Nothing else. Verified: Node v24.22.1, npm 11.19.1, SQLite 3.53.4.

## Install and run locally

```bash
cd apps/backend
npm run migrate     # create apps/backend/data/umkm-os.db
npm run seed        # optional demo data: phone 081234567890, PIN 1234
npm start           # http://localhost:3000
```

No `npm install` is needed (no dependencies). Environment variables: `PORT` (3000), `HOST` (0.0.0.0), `DB_PATH`, `PUBLIC_DIR`; see [.env.example](.env.example).

PowerShell: `$env:PORT="3000"; npm start`.

## Run tests

```bash
cd apps/backend
npm test
```

Result on 2026-12-15: 22 tests, 22 pass (9 unit tests for HPP/units/money/dates/crypto, 13 HTTP integration tests covering auth, catalog, stock, sales, voids, expenses, closing, day lock, reports, CSV, isolation, RBAC, insights/copilot/simulator).

## Build

No build step. The server runs the source and serves `apps/backend/public`.

## Documentation index

- Start here: [docs/README.md](docs/README.md)
- Getting started: [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)
- Codebase guide: [docs/CODEBASE_GUIDE.md](docs/CODEBASE_GUIDE.md)
- API guide: [docs/API_GUIDE.md](docs/API_GUIDE.md) and [spec](docs/TECHNICAL/API_SPECIFICATION.md)
- Database: [docs/DATABASE_GUIDE.md](docs/DATABASE_GUIDE.md)
- Security: [docs/SECURITY_GUIDE.md](docs/SECURITY_GUIDE.md) and [FILE_SAFETY_POLICY](docs/SECURITY/FILE_SAFETY_POLICY.md)
- Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- Troubleshooting: [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- Status and decisions: [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md), [docs/PROJECT_DECISION_LOG.md](docs/PROJECT_DECISION_LOG.md)
- Product: [docs/PRODUCT/](docs/PRODUCT/PRODUCT_VISION.md)
- Technical: [docs/TECHNICAL/TECH_STACK.md](docs/TECHNICAL/TECH_STACK.md)
- Security: [docs/SECURITY/SECURITY_OVERVIEW.md](docs/SECURITY/SECURITY_OVERVIEW.md)
- Version history: [CHANGELOG.md](CHANGELOG.md) · Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) · License: [LICENSE](LICENSE) (MIT, existing)

## Known limitations

- No Flutter Android app yet. The client is a mobile-first web app; offline data sync is not built.
- No SMS OTP, receipt OCR, voice input, LLM wording, PDF export, billing, or live QRIS payment.
- Web client stores the session token in `localStorage`; rate limits are in memory and keyed on socket IP.
- SQLite file is not encrypted at rest; backups are manual; HTTPS is not configured.
- Day lock: no reopen flow yet. Same-day voids are owner-only and require an open day.
- Server needs Node 22.5+ for `node:sqlite`.
