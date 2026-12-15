# DATABASE DESIGN

> **Note (v0.2):** migration v2 (profile, settings, analytics indexes) and the current file location (`backend/data/umkm-os.db`) are documented in [../DATABASE_GUIDE.md](../DATABASE_GUIDE.md).

**Status:** As built in migration v1 (`apps/backend/src/migrations.js`), SQLite 3.53.4. Blueprint model: [../06-data-model.md](../06-data-model.md).

## Tables (18)

| Table | Key columns | Notes |
|---|---|---|
| users | id, phone UNIQUE, name, pin_hash, status, last_login_at | PIN hash is `scrypt$salt$hash` |
| businesses | id, name, sector, timezone, address, phone, day_start_hour, cash_tolerance | one default outlet created at onboarding |
| business_members | business_id, user_id UNIQUE together, role owner/cashier | RBAC source |
| outlets | id, business_id, name, active | default "Outlet Utama" |
| sessions | user_id, business_id (nullable before onboarding), role, token_hash UNIQUE, expires_at, revoked_at | opaque token; only SHA-256 hash stored |
| categories | business_id, name, kind product/expense UNIQUE together | product and expense lists are separate |
| products | kind product/ingredient, category_id, unit, price, hpp_mode fixed/recipe, fixed_hpp, cost_per_unit, track_stock, min_stock, active | ingredients live in the same table with `kind='ingredient'` |
| recipes | product_id UNIQUE, yield_qty > 0, waste_pct 0–100, computed_hpp, computed_at | one recipe per product |
| recipe_items | recipe_id, ingredient_id, qty > 0 UNIQUE together | UNIQUE prevents duplicate ingredient lines |
| transactions | outlet_id, receipt_no, business_date, payment_method, amount_paid, change, is_paid, status, void_of, client_id | UNIQUE (business_id, receipt_no), UNIQUE (business_id, client_id) |
| transaction_items | transaction_id, product_id, name_snapshot, qty, unit_price_snapshot, hpp_snapshot, line_total | snapshot protects old profit |
| expenses | category_id, amount > 0, business_date, paid_from till/other, status, client_id | UNIQUE (business_id, client_id) |
| inventory_movements | product_id, outlet_id, type, qty_delta, unit_cost, ref_type, ref_id, reason, expires_at, business_date | append-only stock ledger; partial UNIQUE index on (ref_type, ref_id, product_id, type) |
| daily_closings | outlet_id, business_date UNIQUE, opening_cash, expected_cash, counted_cash, difference, note | one closing per outlet per day |
| audit_logs | business_id, actor_user_id, action, entity_type, entity_id, detail JSON text, ip, created_at | append-only, no update route |
| schema_migrations | version, name, applied_at | applied by `openDb` |

## Relationships

`users 1–n business_members n–1 businesses`; `businesses 1–n outlets/categories/products/transactions/expenses/audit_logs`; `products 1–0..1 recipes 1–n recipe_items n–1 products (ingredient)`; `transactions 1–n transaction_items`; `inventory_movements n–1 products`; `daily_closings n–1 outlets`.

## Inventory model

- `inventory_movements` is the source of truth. Balance = `SUM(qty_delta)` per product.
- Types: `purchase` (+), `sale` (−), `sale_reversal` (+), `opname` (±), `waste` (−).
- On sale: a recipe product deducts `qty × recipe_item.qty ÷ yield_qty` per ingredient; a tracked product deducts `qty` of itself. Usage is aggregated per product before insert.
- Expiry lots are stored on `purchase` movements (`expires_at`).

## Derived numbers (computed, not stored)

- Gross profit = sales total − Σ(round(hpp_snapshot × qty)).
- Estimated profit = gross profit − recorded expenses.
- Expected cash = opening cash + paid cash sales − expenses paid from till.
- Receivables = completed sales with `is_paid = 0` (payment_method `unpaid`).

## Migration strategy

- Append a new object to `migrations` in `apps/backend/src/migrations.js`. Never edit an applied migration.
- Additive changes only. Test on a copy before a real database.
- Run `npm run migrate` to apply and list.

## Not yet created

`suppliers`, `purchase_orders`, `employees`, `business_insights`, `subscriptions`, `consents`, `attachments`, `devices`, `daily_summaries`. They belong to later phases and are not built because no shipped feature needs them.
