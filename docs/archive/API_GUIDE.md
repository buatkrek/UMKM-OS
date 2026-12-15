# API GUIDE

**Base URL (local):** `http://localhost:3000/v1`
**Content type:** `application/json` (CSV for export). **Auth:** `Authorization: Bearer <token>`.
Full endpoint table: [TECHNICAL/API_SPECIFICATION.md](TECHNICAL/API_SPECIFICATION.md).

## Errors

```json
{ "error": { "code": "UNPROCESSABLE", "message": "Uang diterima kurang dari total belanja." } }
```

| Status | Meaning |
|---|---|
| 400 | Bad input (format, missing field) |
| 401 | No or invalid token |
| 403 | Role not allowed, closed day, or no business yet |
| 404 | Not found in this business |
| 409 | Duplicate (phone, closing already exists, void twice) |
| 422 | Business rule failed (discount too big, missing difference note, unit mismatch) |
| 429 | Rate limited |

## Example flow (curl)

```bash
B=http://localhost:3000/v1

# 1. Register and login
curl -s -X POST $B/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Bu Sari","phone":"081234567890","pin":"1234"}'
TOKEN=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' \
  -d '{"phone":"081234567890","pin":"1234"}' | node -pe 'JSON.parse(fs.readFileSync(0)).token')

# 2. Create business (onboarding)
curl -s -X POST $B/businesses -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Warung Bu Sari","timezone":"WIB","day_start_hour":0}'

# 3. Ingredient, product, recipe
ING=$(curl -s -X POST $B/ingredients -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Kopi bubuk","unit":"g","cost_per_unit":120,"min_stock":500}' | node -pe 'JSON.parse(fs.readFileSync(0)).product.id')
PROD=$(curl -s -X POST $B/products -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Es Kopi Susu","unit":"gelas","price":15000}' | node -pe 'JSON.parse(fs.readFileSync(0)).product.id')
curl -s -X PUT $B/products/$PROD/recipe -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"yield_qty\":1,\"waste_pct\":10,\"items\":[{\"ingredient_id\":\"$ING\",\"qty\":15}]}"

# 4. Purchase stock, then sell
curl -s -X POST $B/inventory/purchases -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"product_id\":\"$ING\",\"qty\":1,\"unit\":\"kg\",\"total_cost\":130000}"
curl -s -X POST $B/sales -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"client_id\":\"abc-123\",\"payment_method\":\"cash\",\"amount_paid\":50000,\"items\":[{\"product_id\":\"$PROD\",\"qty\":2}]}"

# 5. Expense, closing preview, closing
CAT=$(curl -s "$B/categories?kind=expense" -H "Authorization: Bearer $TOKEN" | node -pe 'JSON.parse(fs.readFileSync(0)).categories[0].id')
curl -s -X POST $B/expenses -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"amount\":10000,\"category_id\":\"$CAT\",\"paid_from\":\"till\"}"
curl -s "$B/closings/preview" -H "Authorization: Bearer $TOKEN"
curl -s -X POST $B/closings -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"counted_cash":20000}'

# 6. Reports, dashboard, Copilot, simulator
curl -s "$B/reports/summary" -H "Authorization: Bearer $TOKEN"
curl -s "$B/reports/export.csv?type=sales" -H "Authorization: Bearer $TOKEN" -o sales.csv
curl -s $B/dashboard -H "Authorization: Bearer $TOKEN"
curl -s -X POST $B/copilot -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"question":"Berapa keuntungan saya hari ini?"}'
curl -s -X POST $B/simulator -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"period_days":30,"price_change_pct":10}'
```

## Sale request fields

| Field | Rule |
|---|---|
| items | 1–100 items; `product_id` must be an active menu product of this business; `qty > 0` |
| discount_total | integer ≥ 0, ≤ subtotal |
| payment_method | `cash`, `qris`, `transfer`, `other`, `unpaid` |
| amount_paid | required for `cash`, must be ≥ total; change computed |
| client_id | optional; same value returns the same sale with `duplicate: true` |
| business_date | optional `YYYY-MM-DD`; rejects a closed day |

## Response notes

- `hpp` on products is computed (integer rupiah); `hpp_source` is `fixed`, `recipe`, `recipe_missing`, or `recipe_invalid`.
- Insights return `cards[]` with `type`, `severity`, `title`, `body`, `data_refs`, `suggested_action`.
- Copilot response: `{ answer, facts, source: "rules", note }`.
- No OpenAPI file is generated yet; this guide and API_SPECIFICATION.md are the contract.
