# KNOWN ISSUES — UMKM OS v0.2.1

**Updated:** 2026-12-17 (session 5). Only real, current limitations are listed. Fixed items from this audit are in [FEATURE_AUDIT.md](FEATURE_AUDIT.md) §2.

## Functional gaps (code exists or feature is absent)

| # | Issue | Impact | Workaround / next step |
|---|---|---|---|
| K-01 | API validation and error messages are Indonesian only, also when the UI is English | Mixed-language error toasts in English mode | UI labels, insights, Copilot answers, dates, and numbers are translated. Next step: error-code catalog + frontend mapping (needs API design) |
| K-02 | No category manager UI | Owners cannot add or rename product/expense categories from the app; only the 5 + 2 seeded categories are available | `POST /v1/categories` works via API; add manager UI |
| K-03 | No unarchive for products; cannot remove or change a staff member | Archived products stay archived; staff list only grows | Owner can add a new product with the same name instead |
| K-04 | No inventory movement history screen | Opname/waste/purchase/sale movements are recorded and visible in stock totals only | API `GET /v1/inventory/movements` returns them |
| K-05 | Unpaid sales cannot be marked as paid; no customer records or receivables aging | `unpaid_total` shows in reports and dashboard, but debt settlement is not tracked | Record a new paid sale and void the unpaid one (same day only) — acceptable for now, not a real ledger |
| K-06 | Expenses can only be voided on the same open day; no edit | Wrong amount on a past day stays in reports unless reversed outside the app | Same-day correction via Catat → Pengeluaran → Batalkan |
| K-07 | Insight feedback has no UI buttons | Feedback endpoint is only reachable by API | — |
| K-08 | Dead Stock Rescue suggestions are informational | No done/dismissed state or outcome tracking | Waste can now be recorded in Produk → Bahan |
| K-09 | Onboarding form was not re-submitted in the browser during session 5 | API path is covered by tests; UI risk is low | Browser test to add |
| K-10 | No Excel `.xlsx` import/export, no PDF, no Data Center, no backup/restore UI | Only CSV export of sales/expenses/products; backup via `scripts/backup.sh` | Not built in v0.2 |
| K-11 | No customers, suppliers, purchase orders, invoices/quotations, payables, bank accounts | Out of current data model | Product decision needed |
| K-12 | Multi-outlet UI absent | One default outlet per business; data model already has `outlet_id` | Deferred |
| K-13 | Audit log has no read API/UI | Owner cannot view history in the app | Entries exist in `audit_logs` |
| K-14 | Email is optional and unverified; no PIN reset by email/SMS | Lost PIN needs manual support | No provider configured |
| K-15 | Copilot is rule-based, not an LLM | Only five intents (profit, products, expenses, stock, pricing hint); the UI states this | LLM needs provider + consent |
| K-16 | Currency is IDR only | Display is fixed to IDR; the setting explains this | No conversion or other currency accepted |

## Technical limits

| # | Issue | Notes |
|---|---|---|
| K-17 | No offline mode / service worker | App needs network; manifest icons allow install as a PWA |
| K-18 | Rate limiter is in-memory and keyed by socket IP | Behind a proxy all clients may share one bucket; resets on restart |
| K-19 | Session token stored in `localStorage` | Chosen for a zero-build SPA; keep CSP `'self'` and avoid third-party scripts. See `docs/SECURITY/SECURITY_GUIDE.md` |
| K-20 | SQLite single file | Suitable for one small business per deployment; backup with `scripts/backup.sh` before migrations |
| K-21 | No CI pipeline or automated browser tests in the repository | Browser checks were scripted manually with Playwright during the audit |
| K-22 | No production HTTPS deployment | See `docs/DEPLOYMENT_GUIDE.md` |

## Demo data

| # | Note |
|---|---|
| K-23 | The seeded demo business has sales only for 13–16 Dec 2026 and business "today" is 17 Dec 2026, so today's hero shows IDR 0 and some comparison periods are empty. This is seed data, not a bug |
| K-24 | Seeded stock for "Es batu" is `-100 g` because recorded sales consumed more than recorded purchases. It is shown as recorded |
| K-25 | After the session-5 browser audit the demo database contains one voided expense (`Uji audit`, 1,234) and one waste movement on "Cup plastik" (0.01 pcs). All temporary settings were reverted |

## Session 6 (v0.3.0)

| # | Note |
|---|---|
| K-26 | **Google live sign-in is untested.** The flow is covered by tests with a fake Google client and real RS256/JWKS verification, and by browser checks with a mocked config, but no real Google Cloud credentials exist in this environment. Until `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / redirect URIs are configured, the Google button is hidden (this is intentional, not a bug) |
| K-27 | Behind a TLS-terminating reverse proxy, set `APP_ORIGIN` (and `GOOGLE_REDIRECT_URI`) to the public origin. Without `APP_ORIGIN` the backend derives the origin from `X-Forwarded-Proto` / `Host`; if the proxy does not send the proto header, redirects use `http://` and browsers on an HTTPS preview host show a navigation error |
| K-28 | No notification center/inbox, no push or email delivery, no per-user alert thresholds. Home shows at most three insight cards plus the stock-check card; Dead Stock list and Copilot cover the rest (see `AUDIT_LOG_AND_BACKUP.md` §D) |
| K-29 | Excel export limits: custom ranges stay capped at 366 days like Analytics; Sales Items / Product Performance revenue is pre-discount line totals (transaction discounts are not allocated per item and are shown in workbook notes); there is no Excel import |
| K-30 | Backup/restore are full-database operator scripts only — no per-business restore and no restore API; stop the backend before restoring. No scheduled/off-site backups yet |
| K-31 | Demo dataset ends at 2026-12-17 (capped at "today"); on later dates the demo has no sales after that date, so "today" widgets are empty until the demo is rebuilt with a later date range (the seed still caps at 2026-12-17 by design for this session) |
| K-32 | Demo reset rebuilds the whole demo dataset (~16.3k transactions) in a single transaction, which takes a few seconds; the Usaha page shows a loading state meanwhile |
| K-33 | Copilot remains rule-based (no LLM). Some Indonesian answers embed the raw ISO date range ("2026-09-19 to 2026-12-17") — readable, not localized to date format preferences |
| K-34 | API error messages remain Indonesian even in English UI (unchanged from v0.2) |
| K-35 | `scripts/backup.sh`/`restore.sh` were tested on a copy of the development database in a temp folder; no scheduled backup job, restore drill on production, or off-site copy exists yet |
