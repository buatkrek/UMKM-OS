# API DOCUMENTATION

**Base URL (local):** `http://localhost:3000/v1`
**Format:** JSON (`Content-Type: application/json`); CSV for `GET /v1/reports/export.csv`.
**Auth:** `Authorization: Bearer <token>` unless marked public.
**Currency:** IDR. **Dates:** `YYYY-MM-DD` business dates in the business time zone.
This file replaces `docs/API_GUIDE.md` (archived) and adds the v0.2 analytics, profile, settings, and session endpoints.

## Errors

```json
{ "error": { "code": "UNPROCESSABLE", "message": "Uang diterima kurang dari total belanja." } }
```

| Status | Meaning |
|---|---|
| 400 | Bad input or invalid query |
| 401 | Missing, invalid, expired, or revoked token |
| 403 | Role not allowed, closed day, or no business yet |
| 404 | Not found in this business |
| 409 | Conflict (phone/email taken, already closed, already voided) |
| 422 | Business rule failed (discount too large, note required, unit mismatch) |
| 429 | Rate limited |

Error messages from the API are written in Indonesian. The codes are stable.

## Public

| Method | Path | Notes |
|---|---|---|
| GET | `/v1/health` | `{ ok, service, time }` |
| POST | `/v1/auth/register` | `{ name, phone, pin }`; rate limited |
| POST | `/v1/auth/login` | `{ phone, pin }` → `{ token, expires_at, user, ... }`; rate limited |
| GET | `/v1/auth/config` | `{ google_enabled, demo_enabled }` (new in v0.3) |
| GET | `/v1/auth/google/start` | Google OAuth start; 302 to Google or `?google_error=not_configured`; rate limited (new in v0.3) |
| GET | `/v1/auth/google/callback` | Google OAuth callback; state + cookie check, server-side code exchange, ID token verification; 302 to `/?google=ok&code=…`, `/?google=linked`, or `/?google_error=<code>` (new in v0.3) |
| POST | `/v1/auth/google/exchange` | `{ code }` (one-time, 2 min) → `{ token, expires_at, user, business_id, role }`; rate limited (new in v0.3) |
| POST | `/v1/auth/demo` | Signs in to the isolated demo business owner; 404 when no demo exists; rate limited (new in v0.3) |

## Authentication and sessions

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/v1/auth/me` | any | `{ user: { id, phone, name, email, avatar }, business, role, outlet, today, preferences }` |
| POST | `/v1/auth/logout` | any | Revokes the current session |
| POST | `/v1/auth/change-pin` | any | `{ old_pin, new_pin }`; revokes all other sessions, writes audit, returns `{ revoked }` |
| GET | `/v1/auth/sessions` | any | `{ sessions: [{ id, created_at, expires_at, revoked_at, current, active }] }` (new in v0.2) |
| POST | `/v1/auth/sessions/revoke-others` | any | Revokes every other session of the user; returns `{ revoked }` (new in v0.2) |

`preferences` in `/v1/auth/me`: `{ theme, language, date_format, number_format, default_period }`.

## Profile and settings (new in v0.2)

| Method | Path | Role | Body / Response |
|---|---|---|---|
| GET | `/v1/profile` | any | `{ user: { id, name, phone, email, avatar, created_at, last_login_at, updated_at }, account: { role, business_id, member_since, active_sessions }, business }` |
| PATCH | `/v1/profile` | any | Any of `{ name (2–80), email (optional, valid, unique) or "" to clear, avatar }`; returns the profile object; audited as `profile.update` |
| GET | `/v1/settings` | any | `{ preferences, defaults, options: { themes, languages, date_formats, number_formats, default_periods, avatars, currencies }, business, updated_at }` |
| PATCH | `/v1/settings` | any | Any of `{ theme: light\|dark\|system, language: id\|en, date_format: "DD MMM YYYY"\|"DD/MM/YYYY"\|"YYYY-MM-DD", number_format: "id-ID"\|"en-US", default_period: day\|week\|month\|quarter\|year }`; unknown keys → 400; returns the settings object; audited as `settings.update` |

Allowed avatars: `brand`, `amber`, `blue`, `rose`, `violet`, `slate`. Allowed currency: `IDR` only. Preferences are per user; one user's settings never change another user's.

## Business and staff

| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/v1/businesses` | any (no business yet) | Onboarding: name, sector, timezone, address, phone, day_start_hour, cash_tolerance |
| GET | `/v1/business` | any | Business profile including `currency` (now returned) |
| PATCH | `/v1/business` | owner | Update name, sector, address, phone, timezone, day_start_hour, cash_tolerance, `currency` (must be `IDR`) |
| GET | `/v1/business/members` | owner | Staff list |
| POST | `/v1/business/members` | owner | Add cashier: `{ name, phone, pin, role: "cashier" }` |
| GET | `/v1/outlets` | any | Outlets |

## Catalog, stock, sales, expenses, closing

| Method | Path | Role | Notes |
|---|---|---|---|
| GET/POST | `/v1/categories` | any / owner | `?kind=product\|expense` |
| GET | `/v1/products` | any | Includes computed `hpp`, `hpp_source`, margin |
| GET | `/v1/products/:id` | any | Product + recipe |
| POST | `/v1/products` | owner | Create menu product (or ingredient via `/v1/ingredients`) |
| PATCH | `/v1/products/:id` | owner | Edit product |
| POST | `/v1/products/:id/archive` | owner | Archive product |
| PUT | `/v1/products/:id/recipe` | owner | Replace recipe `{ yield_qty, waste_pct, items: [{ ingredient_id, qty }] }` |
| POST | `/v1/ingredients` | owner | Create ingredient |
| GET | `/v1/inventory` | any | Stock on hand, low stock, expiring lots |
| POST | `/v1/inventory/purchases` | any | `{ product_id, qty, unit, total_cost, expires_at? }` |
| POST | `/v1/inventory/opname` | owner | Stock count |
| POST | `/v1/inventory/waste` | owner | Waste |
| GET | `/v1/inventory/movements` | any | Ledger |
| POST | `/v1/sales` | any | Sale items, discount, payment method, `amount_paid`, `client_id` idempotency |
| GET | `/v1/sales` | any | List with filters |
| GET | `/v1/sales/:id` | any | Detail |
| POST | `/v1/sales/:id/void` | owner | Same-day, open day, `{ reason }`; reverses stock |
| POST | `/v1/expenses` | any | `{ amount, category_id, paid_from: till\|other, note?, business_date? }` |
| GET | `/v1/expenses` | any | List |
| POST | `/v1/expenses/:id/void` | owner | Same-day, open day |
| GET | `/v1/closings/preview` | any | `?date=YYYY-MM-DD` → opening cash, cash sales, cash expenses, expected cash |
| POST | `/v1/closings` | any | `{ business_date?, counted_cash, note? }`; note required when difference ≠ 0 |
| GET | `/v1/closings` | any | History (`?limit=`) |

Sale fields: `items` 1–100 with active menu products of this business and `qty > 0`; `discount_total` integer ≥ 0 and ≤ subtotal; `payment_method` in `cash`, `qris`, `transfer`, `other`, `unpaid`; `amount_paid` required for cash and ≥ total; `client_id` optional (same value returns the same sale with `duplicate: true`). Each line stores `unit_price_snapshot` and `hpp_snapshot`.

## Reports and insights

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/v1/dashboard` | any | Today summary, alerts, recent sales |
| GET | `/v1/reports/summary?from&to` | owner | Sales, COGS, gross profit, expenses, estimated profit, cash sales, unpaid, by-day, top products, expenses by category |
| GET | `/v1/reports/export.csv?type=sales\|expenses\|products&from&to` | owner | CSV download |
| GET | `/v1/insights` | owner | `{ cards: [...] }`; each card has `type`, `severity`, `code`, `params`, `action_code`, `data_refs`, `title`, `body`, `suggested_action` |
| GET | `/v1/insights/dead-stock` | owner | Slow products, expiring lots, slow ingredients with `type` for localized suggestions |
| POST | `/v1/insights/:id/feedback` | owner | Stored in audit log |
| POST | `/v1/copilot` | owner | `{ question, lang?: "id"\|"en" }` → `{ answer, facts, source: "rules", note }` |
| POST | `/v1/simulator` | owner | `{ period_days, price_change_pct, volume_change_pct, ingredient_cost_change_pct, discount_pct }` → base/scenario/break_even |

Insight card codes and action codes are localized in the frontend; `title`/`body`/`suggested_action` remain as Indonesian fallbacks for API consumers.

## Financial analytics (new in v0.2)

### GET `/v1/analytics/report`

Role: **owner**. Query parameters:

| Param | Values | Default | Notes |
|---|---|---|---|
| `period` | `day`, `week`, `month`, `quarter`, `year`, `custom` | `month` | Incomplete calendar period compares with the same elapsed days |
| `date` | `YYYY-MM-DD` | business today | Anchor date for non-custom periods |
| `from`, `to` | `YYYY-MM-DD` | — | Required when `period=custom`; inclusive; `from <= to`; max 366 days |
| `compare` | `previous`, `year_ago`, `custom` | `previous` | Comparison window |
| `from_b`, `to_b` | `YYYY-MM-DD` | — | Required when `compare=custom` |

Response (top-level keys):

| Key | Content |
|---|---|
| `period_a`, `period_b` | `{ from, to, days, partial?, label }`; `period_b` is `null` only if no comparison applies |
| `summary` | Period A metrics: `revenue`, `cogs`, `gross_profit`, `operating_expenses`, `net_profit`, `profit_margin_pct`, `gross_margin_pct`, `transaction_count`, `average_transaction`, `discount_total`, `cash_revenue`, `unpaid_revenue`, `items_sold`, `voided_count` |
| `comparison_summary` | Same metric keys for Period B (or `null`) |
| `changes` | Per metric: `{ a, b, delta, pct, delta_pp?, direction: up\|down\|flat }`; `pct` is `null` when `b` is 0 |
| `by_day` | Every day of Period A: `{ date, revenue, net_profit, transactions, has_data }` |
| `monthly_comparison` | Per month: `{ month_a, month_b, a, b }` with `{ revenue, net_profit, transactions }` or `null` |
| `best_day`, `worst_day` | `{ date, net_profit, revenue, transactions }` or `null` |
| `top_products` | Up to 5: `{ product_id, name, qty_sold, revenue, cogs, gross_profit }` |
| `expenses_by_category` | `[{ category, total }]` |
| `insights` | Analytics insight cards `{ code, severity, params, action_code }` |
| `currency`, `timezone` | `IDR`, business time zone |

`GET /v1/analytics/summary?from&to` (owner) returns `{ from, to, currency, timezone, summary }` for any inclusive range up to 366 days. Default: last 30 days ending today.

Formulas, period fairness, and exclusions are documented in [FINANCIAL_ANALYTICS.md](FINANCIAL_ANALYTICS.md).

## Example flow (curl)

```bash
B=http://localhost:3000/v1

# Register, login
curl -s -X POST $B/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Bu Sari","phone":"081234567890","pin":"1234"}'
TOKEN=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' \
  -d '{"phone":"081234567890","pin":"1234"}' | node -pe 'JSON.parse(fs.readFileSync(0)).token')

# Onboarding
curl -s -X POST $B/businesses -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Warung Bu Sari","timezone":"WIB","day_start_hour":0}'

# Settings and profile
curl -s $B/settings -H "Authorization: Bearer $TOKEN"
curl -s -X PATCH $B/settings -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"theme":"dark","language":"en"}'
curl -s -X PATCH $B/profile -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Bu Sari","email":"sari@example.id","avatar":"amber"}'

# Analytics: month-to-date vs same elapsed days of previous month
curl -s "$B/analytics/report?period=month&compare=previous" -H "Authorization: Bearer $TOKEN"
# Custom window vs custom window
curl -s "$B/analytics/report?period=custom&from=2026-12-01&to=2026-12-16&compare=custom&from_b=2026-11-01&to_b=2026-11-16" \
  -H "Authorization: Bearer $TOKEN"

# Reports, Copilot (localized), simulator
curl -s "$B/reports/summary?from=2026-12-10&to=2026-12-16" -H "Authorization: Bearer $TOKEN"
curl -s -X POST $B/copilot -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"question":"Berapa keuntungan saya hari ini?","lang":"id"}'
curl -s -X POST $B/simulator -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"period_days":30,"price_change_pct":10}'
```

## Session 6 endpoints (v0.3)

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/v1/analytics/export.xlsx` | owner | Same query as `/v1/analytics/report` (`period`, `date`, `from`, `to`, `compare`, `from_b`, `to_b`). Returns an `.xlsx` attachment `UMKM-OS-Analytics-<from>-to-<to>[-vs-<b.from>-to-<b.to>].xlsx`. 400 for invalid ranges; 403 for cashiers. Sheets and rules: `docs/FEATURES/ANALYTICS_EXCEL_EXPORT.md` |
| GET | `/v1/auth/google/link/start` | any session | Returns `{ url }` and sets the OAuth state cookie; 400 when Google is not configured |
| GET | `/v1/auth/google/status` | any session | `{ enabled, linked, google_email, can_unlink }` |
| POST | `/v1/auth/google/unlink` | any session | `{ ok: true }`; 409 for Google-only accounts without PIN |
| POST | `/v1/demo/reset` | owner of the demo business | Rebuilds only the demo dataset; `{ ok, business_name, from, to, counts }`; 403 for real businesses and cashiers |
| GET | `/v1/audit-logs` | owner | Query `limit` (1–200, default 50), `action`, `before` (ISO cursor). `{ logs: [{ id, action, entity_type, entity_id, detail, ip, created_at, actor }], has_more, next_before, actions }`. Read-only |
| GET | `/v1/onboarding` | any session | `{ steps: [{ key, done, count }], completed_count, total, all_done, is_demo, role }` |
| POST | `/v1/onboarding/event` | any session | `{ event: "report_viewed" }` → `{ ok: true }` |

`/v1/auth/me` and user objects now include `google_linked`, `google_email`; `business` includes `is_demo`. `GET /v1/auth/me` also returns `today` for the business timezone as before.

### Examples

```bash
B=http://localhost:3000
TOKEN=$(curl -s -X POST $B/v1/auth/demo | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).token))')
curl -s "$B/v1/analytics/export.xlsx?period=year&date=2025-06-15&compare=year_ago" -H "Authorization: Bearer $TOKEN" -o UMKM-OS-Analytics-2025.xlsx
curl -s "$B/v1/audit-logs?limit=20&action=demo.reset" -H "Authorization: Bearer $TOKEN"
curl -s -X POST $B/v1/copilot -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"question":"Which product generated the highest profit in 2025?","lang":"en"}'
```

Copilot intents added in v0.3: two-year comparison, year-to-date vs last year, best net-profit month, ingredient cost increases, declining products, recommendations; answers include `facts` with the computed figures and stated date ranges. Existing intents and `lang` are unchanged.

## Response notes

- `hpp` on products is computed (integer rupiah); `hpp_source` is `fixed`, `recipe`, `recipe_missing`, or `recipe_invalid`.
- No OpenAPI file is generated yet; this document is the contract.
