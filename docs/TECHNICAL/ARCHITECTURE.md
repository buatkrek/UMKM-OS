# ARCHITECTURE

> **Note (v0.2):** paths below refer to the v0.1 monolith (`apps/backend`). The code now lives in top-level `backend/` (layered API) and `frontend/` (ES-module SPA); see [../PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md), [../BACKEND_GUIDE.md](../BACKEND_GUIDE.md), and [../FRONTEND_GUIDE.md](../FRONTEND_GUIDE.md).

**Status:** As built in v0.1. Blueprint target: [../07-technical-architecture.md](../07-technical-architecture.md).

## Shape

```
Browser (mobile-first web client, Indonesian)
   |  HTTPS (reverse proxy in production), JSON /v1, Bearer token
   v
Node.js process (apps/backend/src)
   ├─ http.js            router, JSON body limit (100 KB), security headers, rate limits, auth
   ├─ db.js              SQLite connection, transaction helper, audit writer
   ├─ migrations.js      append-only schema migrations
   ├─ services.js        shared lookups (business, outlet, date, closed-day guard)
   ├─ lib/               hpp, money, dates, crypto, stock, validate
   └─ modules/           auth, catalog, sales, expenses, inventory, closing, reports, insights
   v
SQLite file (apps/backend/data/umkm-os.db) + static files (apps/backend/public)
```

## Modules

| Module | Owns | Main rules |
|---|---|---|
| auth | users, sessions, businesses, members, outlets, categories | PIN hashed with scrypt; session bound to business and role; onboarding creates outlet + default categories |
| catalog | products, ingredients, recipes, recipe items | Unit whitelist; recipe validation; HPP recompute; archive not delete |
| sales | transactions, transaction items, sale stock movements | Snapshot price and HPP; idempotent `client_id`; receipt numbers per day; void creates reversal |
| expenses | expenses | Category must be expense kind; paid-from till/other; void same day, owner only |
| inventory | inventory_movements | Append-only ledger; balance = SUM(qty_delta); purchases update ingredient cost and lot expiry |
| closing | daily_closings | expected = opening + cash sales − cash expenses; note required for any difference; day lock |
| reports | derived read models | Estimated profit = sales − COGS − recorded expenses; CSV export |
| insights | cards, Copilot, simulator, dead stock, feedback | Rules over ledger data; every card returns `data_refs` |

## Data rules that hold everywhere

- Every business-owned row has `business_id`. The business comes from the session, never from the request body.
- Money is integer rupiah (`INTEGER` columns, `roundRupiah` half-up).
- Stock balance is derived from `inventory_movements`; no running total column to drift.
- Closed day is immutable for sales and expenses. Void is allowed only on the same open day.
- HPP and price are copied into `transaction_items` at sale time.
- Important actions write `audit_logs` (login, business update, product/recipe updates, sale, void, expense, closing, stock changes, staff add, Copilot ask, feedback).

## Idempotency and duplicate safety

- Sales and expenses accept `client_id`; a repeated send returns the original record (`duplicate: true`).
- Sale stock movements use a unique partial index `(ref_type, ref_id, product_id, type)` so the same sale cannot deduct twice.
- Void inserts `sale_reversal` movements; voiding twice returns 409.

## Static client

`public/` is served by the same process with CSP (`script-src 'self'`), `X-Frame-Options: DENY`, `nosniff`, `no-referrer`. All dynamic text is escaped in `app.js`.

## What is not here yet

Offline sync (`/sync/push`, `/sync/pull`), PostgreSQL, Redis, object storage, OTP, LLM, OCR, payment gateway, background jobs. See `docs/IMPLEMENTATION_STATUS.md`.
