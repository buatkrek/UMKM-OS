# FINANCIAL ANALYTICS

**Applies to:** v0.2 (`backend/src/services/{periods,analyticsService,analyticsInsights}.js`, `backend/src/repositories/analyticsRepository.js`, `GET /v1/analytics/report`, `GET /v1/analytics/summary`, frontend tab Laporan → Analitik).

## Formula reference

All values are integer rupiah unless noted. Period A is the selected period; Period B is the comparison period.

| Metric | Formula / rule |
|---|---|
| Revenue (`revenue`) | `SUM(transactions.total)` for sales with `status = 'completed'` in Period A. `total` is after discount. Unpaid sales are included because the sale happened; unpaid value is also shown separately as `unpaid_revenue`. |
| Cost of goods sold (`cogs`) | `SUM(ROUND(transaction_items.hpp_snapshot * qty))` on completed sales. Uses the HPP snapshot stored at sale time, not today's ingredient cost. |
| Gross profit (`gross_profit`) | `revenue - cogs` |
| Operating expenses (`operating_expenses`) | `SUM(expenses.amount)` for expenses with `status = 'recorded'` in the period. Voided expenses are excluded. |
| Net profit (`net_profit`) | `gross_profit - operating_expenses` |
| Net profit margin (`profit_margin_pct`) | `net_profit / revenue * 100`, rounded to 1 decimal. `null` when revenue is 0 (shown as "—"). |
| Gross margin (`gross_margin_pct`) | `gross_profit / revenue * 100`; `null` when revenue is 0 |
| Transaction count (`transaction_count`) | Number of completed sales in the period |
| Average per transaction (`average_transaction`) | `revenue / transaction_count`; 0 when there are no transactions |
| Discounts (`discount_total`) | `SUM(discount_total)` on completed sales |
| Cash revenue (`cash_revenue`) | `SUM(total)` for completed cash sales that are paid |
| Unpaid revenue (`unpaid_revenue`) | `SUM(total)` for completed sales with payment method `unpaid` (or `is_paid = 0`) |
| Items sold (`items_sold`) | `SUM(qty)` on completed sale items |
| Voided count (`voided_count`) | Number of voided sales in the period (for transparency; not used in money formulas) |

Exclusions that apply everywhere:

- Sales with `status = 'voided'` are never counted in revenue, COGS, gross profit, units, or top products.
- Expenses with `status = 'voided'` are never counted.
- Every query is scoped by `business_id` from the session.

### Top products

For each product in Period A:

- `qty_sold` = sum of `qty` on completed sale lines.
- `revenue` = sum of `line_total` (price × qty before the sale-level discount).
- `cogs` = sum of `ROUND(hpp_snapshot * qty)`.
- `gross_profit` = `revenue - cogs`.

Note: sale-level discounts are not allocated to product lines, so the sum of product `revenue` can be higher than period `revenue` when discounts exist. The UI labels this as "gross profit = revenue before discount − COGS at time of sale".

### Expenses by category

`SUM(amount)` grouped by category name for recorded expenses in Period A.

### Comparison changes

For each compared metric (`revenue`, `net_profit`, `gross_profit`, `cogs`, `operating_expenses`, `profit_margin_pct`, `transaction_count`):

- `delta = a - b`
- `pct = b === 0 ? null : (a - b) / |b| * 100` (rounded to 1 decimal)
- `direction`: `up` if delta > 0, `down` if delta < 0, `flat` if delta = 0
- For `profit_margin_pct`: `delta_pp = a - b` (percentage points; `null` if either side is `null`)

When `pct` is `null` (no baseline in Period B), the UI shows the absolute change instead of a percentage, and an insight card explains that Period B has no data.

## Period definitions

Calendar math uses UTC dates on `YYYY-MM-DD` strings. "Today" is the business date in the business time zone (including `day_start_hour`).

| `period` | Period A | Notes |
|---|---|---|
| `day` | anchor date only | `date` defaults to today; a future anchor is clamped to today |
| `week` | Monday → Sunday of the anchor week, capped at today | ISO week (starts Monday) |
| `month` | 1st → last day of the anchor month, capped at today | |
| `quarter` | Calendar quarter (Jan–Mar, Apr–Jun, Jul–Sep, Oct–Dec), capped at today | |
| `year` | Jan 1 → Dec 31 of the anchor year, capped at today | |
| `custom` | `from` → `to` inclusive | `from <= to`, max 366 days |

## Comparison fairness rules (`compare`)

The goal: never compare a partial period with a full period, and never compare different amounts of elapsed time.

| `compare` | Period B |
|---|---|
| `previous`, complete period | The full previous calendar period. Day → previous day. Week → previous week (7 days). Month → previous calendar month, full. Quarter → previous quarter, full. Year → previous year, full. Does not apply to `custom`. |
| `previous`, incomplete (current) period | The same elapsed number of days at the start of the previous calendar period. Example: 1–16 Dec vs 1–16 Nov. Quarter: first N days of the previous quarter. Year: first N days of the previous year. Custom: the same number of days immediately before `from`. |
| `year_ago` | Same calendar dates one year earlier, with day clamping (29 Feb → 28 Feb). Week uses `-364` days (52 weeks) to keep the same weekday. Month uses the same day-of-month clamped to the month length. |
| `custom` | Explicit `from_b` → `to_b` (validated the same way as custom Period A). |

`period_a` and `period_b` include `from`, `to`, `days`. "Complete" is decided by whether Period A's end reaches the natural end of the calendar period. The UI marks an in-progress Period A with the badge "Periode berjalan · N hari" / "In progress · N days".

## Response shape — `GET /v1/analytics/report`

Query: `period`, `date`, `from`, `to`, `compare`, `from_b`, `to_b` (see API_DOCUMENTATION.md).

```json
{
  "currency": "IDR",
  "timezone": "Asia/Jakarta",
  "period_a": { "from": "2026-12-01", "to": "2026-12-15", "days": 15 },
  "period_b": { "from": "2026-11-01", "to": "2026-11-15", "days": 15 },
  "summary": { "revenue": 0, "cogs": 0, "gross_profit": 0, "operating_expenses": 0, "net_profit": 0, "profit_margin_pct": null, "transaction_count": 0, "average_transaction": 0, "...": "..." },
  "comparison_summary": { "...": "same keys for Period B or null" },
  "changes": {
    "revenue": { "a": 0, "b": 0, "delta": 0, "pct": null, "direction": "flat" },
    "profit_margin_pct": { "a": null, "b": null, "delta": null, "pct": null, "delta_pp": null, "direction": "flat" }
  },
  "by_day": [{ "date": "2026-12-01", "revenue": 0, "net_profit": 0, "transactions": 0, "has_data": false }],
  "monthly_comparison": [{ "month_a": "2026-12-01", "month_b": "2026-11-01", "a": { "revenue": 0, "net_profit": 0, "transactions": 0 }, "b": null }],
  "best_day": { "date": "2026-12-15", "net_profit": 0, "revenue": 0, "transactions": 1 },
  "worst_day": { "date": "2026-12-01", "net_profit": 0, "revenue": 0, "transactions": 1 },
  "top_products": [{ "product_id": "...", "name": "...", "qty_sold": 0, "revenue": 0, "cogs": 0, "gross_profit": 0 }],
  "expenses_by_category": [{ "category": "Bahan Baku", "total": 0 }],
  "insights": [{ "code": "profit_up", "severity": "info", "params": {}, "action_code": "check_best_expense" }]
}
```

- `by_day` has one row for every calendar day of Period A; `has_data` marks days with at least one completed sale or recorded expense.
- `best_day` / `worst_day` are based on net profit among days with data; `null` when Period A has no data.
- `monthly_comparison` has one row per month in Period A (paired with the corresponding month of Period B when it exists). The UI shows the monthly chart only when there are at least 2 months.

## Analytics insights

Rule-based, no LLM. Codes and action codes are translated in the frontend (`insights.<code>.title/body`, `insights.action.<action_code>`):

| Code | Meaning |
|---|---|
| `income_up` / `income_down` | Net profit higher/lower than Period B |
| `expense_up` | Operating expenses grew |
| `discount_up` | Discounts grew as a share of revenue |
| `margin_down` | Net margin fell (percentage points) |
| `expense_category` | Largest expense category share |
| `best_day` / `worst_day` | Highest/lowest net-profit day |
| `top_product` | Most profitable product |
| `no_data` | No completed sales or recorded expenses in Period A |
| `no_comparison` | Period B has no data; percentage change is not computed |
| `no_comparison_data_issue` | Comparison window is unusable (e.g. future/custom empty) |

API text for errors and legacy insight fields stays Indonesian; the UI renders the localized templates from `code`/`params`.

## UI (Laporan → Analitik)

- Filter card: period chips (Harian … Kustom), date anchor (or custom from/to), comparison chips (Periode sebelumnya, Tahun lalu, Kustom A vs B with from_b/to_b), Tampilkan button.
- Period A / Period B line with day count and "in progress" badge.
- Hero: net profit of Period A with the comparison badge; revenue, COGS, and operating expenses below.
- 8 metric cards: revenue, COGS, gross profit, operating expenses, net profit, profit margin, transactions, average per transaction.
- Extra details: discounts, cash revenue, unpaid revenue, items sold, voided count.
- Comparison card: paired horizontal bars for revenue and net profit, then per-metric A vs B with change badges (percent, absolute amount when there is no baseline, percentage points for margin).
- Trend chart: daily revenue (thick) + net profit (thin) bars; for ranges over 62 days the chart switches to daily revenue only (`.vchart.xlong`) and the monthly chart shows net profit per month.
- Monthly comparison chart: paired bars per month (Period A vs Period B).
- Best day / worst day cards; daily breakdown table (first 10 data days, toggle for all); top products; analytics insight cards; formula note.
- All charts are CSS bars with `title` tooltips; no chart library.

## Tests

`backend/tests/analytics.test.js` covers:

- Period resolution: complete vs incomplete periods, same-elapsed-days comparison, week/quarter/year rules, year_ago with clamping and `-364` for weeks, custom ranges, validation errors.
- Formula correctness on seeded sales and expenses, voided sales and voided expenses excluded.
- HPP snapshot used (later cost changes do not rewrite history).
- Owner-only access and business isolation.
- `GET /v1/analytics/summary` range validation.

## Known limits

- Only IDR is supported; no currency conversion.
- No cash-flow statement, balance sheet, or tax report yet.
- Product-level revenue is before sale-level discount; discounts are reported at the order level.
- Analytics Excel export exists since v0.3.0 (see [FEATURES/ANALYTICS_EXCEL_EXPORT.md](FEATURES/ANALYTICS_EXCEL_EXPORT.md)); CSV export still covers sales, expenses, and products only.
- Daily breakdown uses business dates; cross-midnight sales follow `day_start_hour`.
