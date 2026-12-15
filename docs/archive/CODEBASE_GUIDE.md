# CODEBASE GUIDE

**Status:** v0.1. Read this after [GETTING_STARTED.md](GETTING_STARTED.md).

## What the app does

A small business OS for culinary UMKM: record sales, expenses, ingredient purchases and stock; compute HPP from recipes; close the day with a cash check; view profit reports; get rule-based insight, simulator, dead-stock, and Guardian alerts.

## Where things live

| Question | Answer |
|---|---|
| Where does the HTTP server start? | `apps/backend/src/index.js` -> `startServer()` in `src/server.js` |
| Where are routes registered? | `buildApp()` in `src/server.js`; each module exports `registerXRoutes(router)` |
| How do auth, rate limits, static files work? | `src/http.js` (`createRouter`, `authenticate`, `serveStatic`, `handle`) |
| Where is the database opened and migrated? | `src/db.js` (`openDb`, `tx`, `audit`), schema in `src/migrations.js` |
| Where are financial calculations? | `src/lib/hpp.js` (recipe HPP, margin, line totals, sale totals, unit conversion), `src/lib/money.js` |
| Where is inventory calculated? | `src/lib/stock.js` (balance, low stock, expiring lots); movements written in `modules/sales.js`, `modules/inventory.js` |
| Where is authentication? | `src/modules/auth.js`, hashing/tokens in `src/lib/crypto.js` |
| Where is authorization? | Route options `{ roles: [...] }`; `requireBusiness()` in `modules/auth.js` |
| Where is the client? | `apps/backend/public/index.html`, `app.js`, `styles.css` |
| Where are tests? | `apps/backend/tests/` (`hpp.test.js`, `api.test.js`, `helpers.js`) |
| Where are dates/timezones handled? | `src/lib/dates.js` (`businessDate`, `addDays`) |
| Where is validation? | `src/lib/validate.js` and inline checks in modules |

## Modules at a glance

- **auth.js** — register, login, logout, change PIN, me, create/update business, members, outlets.
- **catalog.js** — categories, products, ingredients, recipe replace, computed HPP on read.
- **sales.js** — create sale (snapshot price/HPP, deduct stock, idempotency), list, detail, void with reversal.
- **expenses.js** — create, list, void.
- **inventory.js** — stock list, purchase (unit conversion, cost update, expiry lot), opname, waste, movements.
- **closing.js** — preview cash position, create closing, history.
- **reports.js** — `summary()` used by reports, dashboard, and insights; CSV export; dashboard.
- **insights.js** — rule-based insight cards, Copilot, simulator, dead stock, feedback.

## Walkthrough: recording a sale

1. `POST /v1/sales` reaches `registerSalesRoutes` in `modules/sales.js`.
2. `requireBusiness(session)` gets the business id; outlet and date are resolved (`services.js`); `assertDayOpen` rejects a closed day.
3. `client_id` is checked for an existing sale (returns it with `duplicate: true`).
4. Each item's product is loaded, must belong to the business and be an active menu product. HPP is computed (`computeProductHpp` in `catalog.js`): fixed, or from recipe with `computeRecipeHpp`.
5. `saleTotals()` computes subtotal, discount, total. Payment rules set `amount_paid`, `change`, `is_paid`.
6. Inside `tx()`: receipt number from `nextReceiptNo`, insert transaction and items (with snapshots). For each line, stock usage is collected (recipe ingredients: `qty × item.qty ÷ yield_qty`; tracked product: `qty`), then one negative `'sale'` movement per product is inserted. Audit entry `sale.create`.
7. Response includes the transaction with items and line gross profit.

Void (`POST /v1/sales/:id/void`): owner only, same open day, reason required. Marks `status='voided'`, inserts positive `'sale_reversal'` movements, writes audit `sale.void`.

## Walkthrough: daily closing

`GET /v1/closings/preview` -> `cashPosition()`: opening = previous closing's counted cash (or override), cash sales = completed paid cash sales for the date, cash expenses = recorded expenses paid from till. Expected = opening + cash sales − cash expenses.

`POST /v1/closings` stores the closing; a non-zero difference requires a note. All later sales/expenses for that outlet and date fail with 403.

## Walkthrough: HPP update after a purchase

`POST /v1/inventory/purchases` converts qty to the ingredient base unit (`convertQty`), computes `unit_cost = round(total_cost / baseQty)`, inserts a `'purchase'` movement with optional expiry, updates `products.cost_per_unit`, writes an audit entry with before/after cost. The next read of any recipe using that ingredient recomputes and caches `recipes.computed_hpp`.

## Conventions

- Money is integer rupiah. Round with `roundRupiah` (half-up).
- Never delete financial rows. Void or reverse.
- Every handler returns `{ body }` / `{ status, body }` or `{ __text, headers }` for CSV; throw `AppError` helpers for errors.
- Validate all input with `lib/validate.js`.
- Add tests for any business rule you change.

## Client (public/app.js)

Single module: state `S`, `api()` fetch wrapper, `renderAuth`, `renderOnboarding`, `renderHome`, `renderCatat` (+ sale/expense/purchase/opname tabs), `renderProduk` (products, ingredients, recipe editor), `renderLaporan` (reports, CSV, insights, dead stock, Copilot, simulator), `renderUsaha` (closing, history, settings, staff, PIN). Token in `localStorage`. All dynamic text passes through `esc()`.
