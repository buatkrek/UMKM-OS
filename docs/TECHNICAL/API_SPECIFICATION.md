# API SPECIFICATION

Base: `/v1`. JSON in and out. Errors: `{ "error": { "code", "message", "details?" } }`. Auth header: `Authorization: Bearer <token>`.
> **Current contract (v0.2):** [../API_DOCUMENTATION.md](../API_DOCUMENTATION.md) (adds analytics, profile, settings, and session endpoints). This file describes the v0.1 endpoints; the archived v0.1 guide is at [../archive/API_GUIDE.md](../archive/API_GUIDE.md).

## Public

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | /v1/health | — | liveness |
| POST | /v1/auth/register | name, phone, pin | rate limit 10 / 10 min / IP |
| POST | /v1/auth/login | phone, pin | returns token + business_id + role; rate limit 15 / 5 min |

## Authenticated (any role)

| Method | Path | Notes |
|---|---|---|
| GET | /v1/auth/me | user, business (or null), role, today |
| POST | /v1/auth/logout | revokes current token |
| POST | /v1/auth/change-pin | old_pin, new_pin; revokes other sessions |
| POST | /v1/businesses | onboarding; creates outlet + default categories |
| GET | /v1/outlets | default outlet |
| GET | /v1/categories?kind= | product or expense |
| GET | /v1/products?kind=product\|ingredient&q=&include_archived=1 | includes computed hpp, stock |
| GET | /v1/products/:id | includes recipe if any |
| GET | /v1/dashboard | today, yesterday, drawer, best sellers, recent, low stock, expiring |
| POST | /v1/sales | items, discount_total, payment_method, amount_paid (cash), client_id |
| GET | /v1/sales?date=&limit= | transaction list |
| GET | /v1/sales/:id | detail |
| POST | /v1/expenses | amount, category_id, paid_from, note, client_id |
| GET | /v1/expenses?limit= | list |
| POST | /v1/inventory/purchases | product_id, qty, unit, total_cost, expires_at, note |
| GET | /v1/inventory | stock of ingredients and tracked products |
| GET | /v1/inventory/movements?product_id=&limit= | ledger |
| GET | /v1/closings/preview?date=&opening_cash= | cash position |
| POST | /v1/closings | counted_cash, note, business_date, opening_cash |
| GET | /v1/closings?limit= | history |

## Owner only

| Method | Path | Notes |
|---|---|---|
| PATCH | /v1/business | name, address, phone, timezone, day_start_hour, cash_tolerance |
| GET/POST | /v1/business/members | list / add cashier (name, phone, pin) |
| POST | /v1/categories | name, kind |
| POST | /v1/products | product |
| POST | /v1/ingredients | ingredient |
| PATCH | /v1/products/:id | product or ingredient fields |
| POST | /v1/products/:id/archive | archive |
| PUT | /v1/products/:id/recipe | yield_qty, waste_pct, items[{ingredient_id, qty}] |
| POST | /v1/inventory/opname | product_id, counted_qty, reason |
| POST | /v1/inventory/waste | product_id, qty, reason |
| POST | /v1/sales/:id/void | reason; same day only |
| POST | /v1/expenses/:id/void | reason; same day only |
| GET | /v1/reports/summary?from=&to= | summary, top_products, by_day, expenses_by_category |
| GET | /v1/reports/export.csv?type=sales\|expenses\|products&from=&to= | CSV download |
| GET | /v1/insights | cards with data_refs |
| GET | /v1/insights/dead-stock | slow products, expiring lots, slow ingredients |
| POST | /v1/insights/feedback | insight_id, result done/dismissed/helpful/not_helpful |
| POST | /v1/copilot | question (rule-based) |
| POST | /v1/simulator | period_days, price_change_pct, volume_change_pct, ingredient_cost_change_pct, discount_pct |

## Status codes

200 OK, 201 Created, 400 validation, 401 missing/invalid token, 403 role or closed-day violation, 404 not found in this business, 409 conflict/duplicate, 413 body too large, 422 business rule (HPP, discount, missing note), 429 rate limit, 500 internal.

## Not in the API yet

Sync endpoints, attachments, insights table, billing, suppliers, OTP, AI provider endpoints.
