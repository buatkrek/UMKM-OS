# 06 — Data Model

Contents: design rules, entities, and relationships for the initial database plan.

## 1. Design Rules

- Every business-owned table has `business_id`. Access control always filters by it.
- Money is stored as integer rupiah (no decimals). Never float.
- IDs are UUIDs made on the device (UUIDv7 recommended). Offline records are then unique and sortable.
- Times are stored in UTC. The business timezone decides the business day.
- Money and stock records are append-only. Correct them with a reversal or void record. Never delete silently.
- Synced tables carry sync fields: `created_at`, `updated_at`, `deleted_at`, `created_by`, `device_id`, `version`.
- Indexes: `(business_id, updated_at)` for sync pull; `(business_id, business_date)` on transactions and expenses; unique `(business_id, receipt_no)`.

## 2. Entities

The 14 entities from the brief, plus additions marked *(add)*.

| Entity | Key fields | Notes |
|---|---|---|
| **users** | id, phone, name, pin_hash, status, last_login_at | Global identity |
| **businesses** | id, name, sector, currency (IDR), timezone, address, phone, logo_url, day_start_hour, owner_user_id, settings (JSONB) | One business per MVP user; the model allows many |
| **business_members** *(add)* | id, business_id, user_id, role (owner / cashier), status, invited_at | Role control; needed for staff |
| **outlets** *(add)* | id, business_id, name, address, active | One default outlet in MVP; unlocks multi-outlet |
| **categories** | id, business_id, name, type (product / expense), sort | Separate lists for products and expenses |
| **products** | id, business_id, category_id, name, sku, unit, price, hpp_mode (fixed / recipe), fixed_hpp, track_stock, min_stock, active, image_url | Archive if used; do not delete |
| **recipes** | id, business_id, product_id (unique), yield_qty, yield_unit, computed_hpp, computed_at | One recipe per product in MVP |
| **recipe_items** *(add; or JSONB)* | id, recipe_id, ingredient_product_id, qty, unit | The ingredient is also a product (type = ingredient) |
| **transactions** | id, business_id, outlet_id, receipt_no, business_date, created_by, cashier_id, subtotal, discount_total, total, payment_method, amount_paid, change, status (completed / voided), void_of, note, device_id | Immutable after create, except the void link |
| **transaction_items** | id, transaction_id, product_id, name_snapshot, qty, unit_price_snapshot, hpp_snapshot, discount, line_total | Snapshots protect old profit |
| **expenses** | id, business_id, outlet_id, category_id, amount, business_date, paid_from (till / other), note, attachment_id, created_by, status (recorded / voided) | |
| **inventory** | id, business_id, product_id, outlet_id, qty_on_hand, avg_cost, updated_at | Current balance only; detail is in movements |
| **inventory_movements** | id, business_id, product_id, outlet_id, type (sale / purchase / opname / waste / adjustment / transfer), qty_delta, unit_cost, value_delta, ref_type, ref_id, reason, expires_at (optional lot), business_date, created_by | Source of truth for stock. Balance = sum |
| **suppliers** | id, business_id, name, phone, notes, active | MVP: optional link on stock-in |
| **employees** | id, business_id, user_id (optional), name, role, phone, active, joined_at | Phase 4 module; the table can exist early |
| **daily_closings** *(add)* | id, business_id, outlet_id, business_date, opening_cash, expected_cash, counted_cash, difference, note, closed_by, closed_at, device_id | Unique per outlet and day |
| **business_insights** *(add; required by brief)* | id, business_id, type, period_start, period_end, severity, title, body, data_refs (JSONB, the numbers used), suggested_action, status (new / seen / done / dismissed), feedback | Written by rules or AI. Keeps every "why" auditable |
| **audit_logs** | id, business_id, actor_user_id, action, entity_type, entity_id, before (JSONB), after (JSONB), at, device_id, ip | Append-only. Used by Guardian and for trust |
| **attachments** *(add)* | id, business_id, kind (receipt / product / logo), storage_key, mime, size, uploaded_at, sync_state | Files sync separately from records |
| **subscriptions** *(add, Phase 3)* | id, business_id, plan, status, starts_at, ends_at, provider_ref | Billing |
| **consents** *(add, for privacy and Passport)* | id, business_id, user_id, purpose, granted_at, revoked_at, scope | Required before any sharing |
| **devices** *(add)* | id, user_id, business_id, platform, app_version, last_seen_at, push_token | Sync, sessions, push |

## 3. Relationships

```
users 1—n business_members n—1 businesses
businesses 1—n outlets
businesses 1—n categories (products and expenses)
categories 1—n products
products 1—0..1 recipes 1—n recipe_items n—1 products (ingredient)
businesses 1—n transactions 1—n transaction_items n—1 products
transactions 1—n inventory_movements
transaction_items 1—n inventory_movements
businesses 1—n inventory_movements n—1 products
businesses 1—n expenses n—1 categories
expenses n—0..1 attachments
products 1—1 inventory (per outlet)
inventory is derived from inventory_movements
businesses 1—n suppliers
suppliers 1—n inventory_movements (purchase ref, optional)
businesses 1—n employees n—0..1 users
employees 1—n transactions (cashier_id)
businesses 1—n daily_closings (unique: outlet + business_date)
businesses 1—n business_insights
businesses 1—n audit_logs n—1 users
businesses 1—n subscriptions
businesses 1—n consents
```

## 4. Derived Numbers

Sales totals, profit, and cash flow are computed from transactions, expenses, and HPP snapshots. Use summary queries, or a small `daily_summaries` table built by a background job.

Do not keep many hand-maintained running totals. They drift and break when devices work offline.

## 5. Notes for the Build Phase

- Add a `daily_summaries` table only when report queries become slow.
- Keep `transaction_items.hpp_snapshot` even when recipes are not in use. Fixed HPP is copied there too.
- Expiry dates on stock lots (`inventory_movements.expires_at`) enable Dead Stock Rescue later. Collect them when possible.
