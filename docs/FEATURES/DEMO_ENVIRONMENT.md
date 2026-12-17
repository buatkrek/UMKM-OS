# Demo Environment

Status: **implemented and tested** (session 6, v0.3.0).

An isolated demonstration business, **Kedai Rasa Nusantara**, with three years of realistic, interconnected data (2024-01-01 → 2026-12-17). It never mixes with real customer data.

## Access

- Login screen → **Coba Demo / Try Demo** button (shown only when a demo business exists).
- Manual login: phone **080000000001**, PIN **1234**, owner "Rina Pemilik".
- The top bar shows a **DEMO** badge for the whole session while the business has `is_demo = 1`.
- The API also accepts `POST /v1/auth/demo` (no credentials needed; returns a session for the demo owner; rate limited 20 per 5 minutes; 404 "Lingkungan demo belum tersedia…" when no demo business exists).

## Business profile

- Name: Kedai Rasa Nusantara. Type: Indonesian food and beverage (sector `kuliner`). Currency IDR. Timezone Asia/Jakarta. Address: Jl. Kaliurang No. 45, Yogyakarta. Day start 00:00, cash tolerance Rp 10,000.
- 8 products: Nasi Ayam (25,000), Nasi Goreng (22,000), Mie Goreng (20,000), Kopi Susu (18,000), Es Teh (7,000), Jus Jeruk (15,000), Pisang Goreng (12,000), Air Mineral (5,000, fixed HPP 2,500, tracked stock).
- 16 ingredients with units (g, ml, pcs), 7 recipes (all products except bottled Air Mineral), 9 categories (product categories + expense categories).

## Dataset (deterministic, seed 20241217 via mulberry32)

| Data | Count |
|---|---|
| Completed sales transactions | 16,292 |
| Voided sales transactions | 8 |
| Transaction line items | 27,063 |
| Purchases (stock-in, with expiry for perishables) | 1,296 |
| Inventory movements | 19,376 (completed sales are aggregated into one movement per ingredient per day, `ref_type = 'sale_day'`, `ref_id = 'day-YYYY-MM-DD'`; voided sales keep a sale + reversal pair) |
| Operating expenses | 530 |
| Daily closings | 1,081 (2024-01-01 → 2026-12-16 closed, 2026-12-17 left open) |
| Waste movements | 97 |
| Stock opname adjustments | 452 |
| Audit log rows | 402 |

All IDs are fixed (`demo-biz`, `demo-user-owner`, `demo-outlet`, `demo-prod-<key>`, …), so reset reproduces identical counts and totals.

## Business story

- Gradual growth: revenue 166.5M (2024) → 217.7M (2025) → 256.9M (2026 YTD); net profit 61.6M → 77.0M → 80.0M; transaction volume grows each year.
- Weekdays vs weekends: weekend days sell more on average; Ramadan/Lebaran months (e.g. March 2025) show seasonal peaks.
- Ingredient purchase costs rise over time (rice +20 %, coffee +16.7 %, etc.), which flows into recipe HPP and historical HPP snapshots.
- Products differ in profitability; Mie Goreng and Jus Jeruk show declining demand/profit in the last 90 days of 2026; some new items gain share.
- Realistic cash: opening cash carries over from the previous closing; some days have small cash differences (within tolerance) and a few larger ones; the final closing balances to 0.
- A handful of voided sales (same-day), waste with reasons, opname adjustments, low-stock/expiring lots. Stock is never negative.

## Data integrity guarantees (verified by `backend/tests/demo.test.js`)

- Dates: minimum 2024-01-01, maximum 2026-12-17 (never beyond "today" or the dataset end), all 36 months have transactions, no records in the future.
- Every completed/voided transaction: subtotal = sum of line items' `line_total`; total = subtotal − discount; cash: amount paid ≥ total and change = paid − total; unpaid: `is_paid = 0`, paid = 0.
- Historical HPP: every sale line's `hpp_snapshot` equals the recipe HPP computed from `ingredientCostAt(key, saleDate)` (plus fixed HPP 2,500 for Air Mineral); Nasi Ayam's snapshot changes over time and rises with costs.
- Stock ledger: per-ingredient sale movements equal recipe usage from all sale lines; waste always decreases stock and has a reason; book stock never negative; all pre-end-date days are closed.
- Closing cash chain: opening = previous counted; expected = opening + cash sales − cash expenses; difference = counted − expected; consecutive dates without gaps.
- No orphaned records (items, transactions, expenses, movements, recipes, closings all belong to existing parents in the same business); no duplicate receipt numbers; every recipe-mode product has a recipe.
- Analytics, Excel export, Simulator, Dead Stock Rescue, and Copilot all read the same rows and match SQL: 2025 report equals DB sums; export workbook equals report; simulator base equals the database; dead-stock items belong to the demo business; Copilot answers use DB values and change when the data changes.
- Isolation: demo users only see demo data; real owners only see their own data (checked for lists, dashboard, export, Copilot); reset never changes real rows (`businesses.is_demo = 0`, users, transactions, products unchanged); only one demo business exists.

## Seeding and reset

Kept separate from migrations and from the normal seed (`backend/src/seed.js`).

```bash
cd backend
npm run migrate        # migrations first (v1 → v3), demo seeding is not part of migrations
npm run seed:demo      # create demo environment if missing (idempotent: prints "sudah ada" otherwise)
npm run demo:reset     # rebuild the demo dataset (equivalent: node src/seedDemo.js --reset)
# or: DB_PATH=... node src/seedDemo.js [--reset]
```

API reset: `POST /v1/demo/reset` — owner of the demo business only (cashiers get 403; owners of real businesses get 403 because `is_demo = 0`). The UI action is **Usaha → Lingkungan Demo → Reset data demo** with a confirmation dialog. It writes an audit entry `demo.reset` with the new counts.

How reset stays safe:

1. It only deletes rows whose `business_id` has `is_demo = 1` (plus `onboarding_events` for that business and the demo business's membership/outlet rows). The business row is updated in place; the fixed demo user row and its sessions are kept so the active demo session stays valid.
2. Before deleting, it refuses to continue if the demo phone belongs to a real account or if the demo business id is not `demo-biz`.
3. Deletion order respects foreign keys; no `ON DELETE CASCADE` is relied on.
4. It never runs a database-wide reset, never touches non-demo businesses or users, and never resets the SQLite file.
5. Result is reproducible: same PRNG seed, same counts and totals after each reset (verified in tests).

## Configuration

`GET /v1/auth/config` returns `{ google_enabled, demo_enabled }`; `demo_enabled` is true only when a business with `is_demo = 1` exists. The login screen shows the Try Demo button only when it is true.

## Copilot with demo data

The rule-based Copilot (`backend/src/modules/insights.js`) answers historical questions from the authorized business's rows only, for example:

- "Which product generated the highest profit in 2025?" → product, quantity, revenue, gross profit for 2025-01-01…2025-12-31.
- "How did revenue change between 2024 and 2025?" → 2024 vs 2025 revenue, net profit, transactions, percentage change.
- "Which month had the highest net profit?" → top months with revenue, expenses, net profit.
- "Which ingredients have the highest cost increases?" → first vs last purchase price in the chosen window (last 365 days or a named year; falls back to all-time data with a stated limitation).
- "Which products are losing profitability?" → compares two equal periods (H1 vs H2 of a named year, otherwise last 90 days vs the previous 90 days) and lists quantity, gross profit, margin changes with reasons.
- "What business actions could improve profit?" → labelled **recommendations** based on the last 30 days of recorded data plus the detected declining products / cost increases, with the basis (sales and estimated profit) shown. Suggestions are explicitly separated from recorded facts.
- "How does this year's performance compare with last year?" → year-to-date vs the same dates one year earlier.

Existing intents (today's profit, top product, stock, expenses, sales of a named period) are preserved. Unknown questions return `understood: false` with a short list of supported topics instead of inventing an answer. With no data, the answer says so.

Demo examples (17 Dec 2026): 2025 revenue Rp 217,694,500 vs 2024 Rp 166,512,000 (+30.7 %); net profit Rp 76,991,940 vs Rp 61,600,015; best month December 2025 (Rp 8,403,223); cost increases: Beras 15 → 18 (+20 %), Kopi bubuk 150 → 175 (+16.7 %), Cup plastik 900 → 1,000 (+11.1 %); declining products: Mie Goreng, Jus Jeruk.

## Files

- `backend/src/services/demoSeed.js` — constants (`DEMO`, `PRODUCTS`, `INGREDIENTS`), `ingredientCostAt`, `demoExists`, `demoEndDate`, `seedDemoData(db, { reset, today, actorUserId })`.
- `backend/src/seedDemo.js` — CLI.
- `backend/src/modules/googleAuthRoutes.js` — `registerDemoRoutes` (`POST /v1/auth/demo`, `POST /v1/demo/reset`).
- `backend/src/migrations.js` — v3 adds `businesses.is_demo` (demo seeding itself is not a migration).
- `backend/tests/demo.test.js` — 6 tests covering coverage, integrity, analytics/export/simulator/dead-stock, Copilot, isolation/reset, unavailable demo entry.

## Limitations

- The dataset ends on 2026-12-17 (capped at "today"); on later dates the demo has no sales after that date, so "today" widgets are empty — that is data, not a bug.
- Daily sales are aggregated per ingredient per day for stock movements; receipt numbers are sequential per day.
- No customer or supplier records are generated because those modules do not exist in UMKM OS.
- The old 2026-12-15 seed (`npm run seed`, "Warung Bu Sari") is a different, smaller seed and still exists for development.
