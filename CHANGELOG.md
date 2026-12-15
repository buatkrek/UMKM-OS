# Changelog

All notable changes to UMKM OS. Format follows Keep a Changelog; versions use SemVer.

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
