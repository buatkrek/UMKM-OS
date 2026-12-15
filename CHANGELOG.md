# Changelog

All notable changes to UMKM OS. Format follows Keep a Changelog; versions use SemVer.

## [Unreleased] — 2026-12-15 (session 3)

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
