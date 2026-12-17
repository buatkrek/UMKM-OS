# Analytics Excel Export (`.xlsx`)

Status: **implemented and tested** (session 6, v0.3.0).
Owner-only. The workbook is built on the backend from the same queries as the Analytics screen, so exported figures always equal the numbers shown on screen.

## How to use

1. Sign in as the **owner** and open **Laporan → Analitik**.
2. Choose the period (day, week, month, quarter, year, or custom up to 366 days), the date, and the comparison (previous, year ago, or custom A vs B).
3. Click **Export Excel** in the export card above the period summary.
4. The browser downloads `UMKM-OS-Analytics-<from>-to-<to>.xlsx` (with `-vs-<b.from>-to-<b.to>` added when a comparison period is active).

The export uses the exact filters shown on screen at that moment. Filters are read and validated again before the request, and the backend repeats the same validation (400 for invalid ranges).

## API

`GET /v1/analytics/export.xlsx` — same query parameters as `GET /v1/analytics/report` (`period`, `date`, `from`, `to`, `compare`, `from_b`, `to_b`). Roles: `owner`. Response: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` with `Content-Disposition: attachment; filename="UMKM-OS-Analytics-....xlsx"`. Errors use the normal JSON error envelope (400 validation, 401, 403, 404).

## Workbook structure

Sheets are created in this order; a sheet is included only when it has meaningful data (except Executive Summary and Period Comparison, which are always present). Each sheet has a title row, a business + period subtitle, a header row (bold, coloured, frozen below row 4), column widths, and an autofilter on detailed tables. Notes appear below summary sheets.

| Sheet | Contents |
|---|---|
| Executive Summary | Business name, selected reporting period (A) and comparison period (B) when present, export timestamp (UTC + business timezone), then metrics: revenue, COGS, gross profit, operating expenses, net profit, net profit margin, transaction count (A, B, and change when a comparison exists), plus discounts, cash revenue, unpaid revenue, items sold, voided count; notes on calculation rules |
| Daily Breakdown | Date, Revenue, COGS, Gross Profit, Expenses, Net Profit, Transactions, Profit Margin for each day of period A that has data; totals row |
| Transactions | Transaction ID, Date, Transaction No, Payment Method, Status, Payment Status, Subtotal, Discount, Total, Amount Paid, Change, Cashier, Note — completed sales only |
| Sales Items | Date, Transaction No, Product, Quantity, Selling Price, Line Discount, Historical HPP (unit), COGS, Revenue, Gross Profit — one row per sale line; totals row |
| Expenses | Date, Category, Description, Amount, Paid From, Status — recorded expenses only (voided excluded); totals row |
| Product Performance | Rank, Product, Quantity Sold, Revenue, HPP, Gross Profit, Profit Contribution, Sales Performance — ranked per period A (and B when comparison exists); totals row |
| Period Comparison | Metric, Current Period, Comparison Period, Difference, Change (%) for revenue, COGS, gross profit, operating expenses, net profit, profit margin (percentage-point difference), transactions, average per transaction. Without a comparison, the comparison columns say "n/a" and a note explains why |

Empty period: only **Executive Summary** (with zero values and a note) and **Period Comparison** (with "n/a" and a note) are written.

## Formatting

- Currency: `"Rp"#,##0` and `"Rp"#,##0;[Red]-"Rp"#,##0` (negatives red), no decimals (whole rupiah).
- Percent: `0.0%`. Date: `yyyy-mm-dd`. Decimal: `#,##0.00`. Integer: built-in `#,##0`.
- Header rows bold with fill; totals rows bold; sheet titles larger bold with a bottom border; notes italic grey.
- Text is stored as inline strings, so the workbook opens without a shared-string table and is valid OOXML.

## Financial rules (single source of truth)

The workbook is assembled by `backend/src/services/analyticsExport.js` from `buildAnalyticsReport()` (the Analytics report used by the UI) plus detail queries with the identical scope:

- Completed sales only (`status = 'completed'`); voided sales excluded everywhere. Recorded expenses only; voided expenses excluded.
- Scope: `business_id = ?` and `business_date BETWEEN from AND to` (period B is used for the comparison columns).
- Revenue = `SUM(total)` (after discount; unpaid sales included, shown separately in the summary).
- COGS = `SUM(ROUND(hpp_snapshot * qty))` per line; **historical HPP snapshot from sale time**, never current ingredient cost.
- Gross profit = revenue − COGS. Net profit = gross profit − operating expenses. Margin = net profit ÷ revenue × 100.
- Sales Items and Product Performance revenue = pre-discount line totals (`line_total`), because item-level discounts are not stored separately; workbook notes state this. Discounts only exist at transaction level (they reduce the transaction total and the report-level revenue). Transaction-level totals always equal the Analytics summary.
- Rounding: rupiah amounts are rounded once per line, then summed, exactly like the Analytics report.
- One row per transaction / sale line / expense; queries are ordered deterministically; no duplicates or omissions.

## Implementation

- `backend/src/lib/xlsx.js` — zero-dependency XLSX writer: ZIP container via `node:zlib.deflateRawSync` + CRC32, OOXML worksheet/workbook/styles XML, inline strings, number formats, frozen panes, autofilter, merged title rows, column widths. No npm packages.
- `backend/src/services/analyticsExport.js` — `buildAnalyticsWorkbook(db, businessId, filters, { businessName, today, now })` and `analyticsExportFilename(report)`.
- `backend/src/repositories/analyticsRepository.js` — added `exportTransactions`, `exportSaleItems`, `exportExpenses`, `productPerformance`.
- `backend/src/controllers/analyticsController.js` — `GET /v1/analytics/export.xlsx`.
- `backend/src/http.js` / `middleware/security.js` — `sendBuffer` for binary responses with the standard security headers.
- Frontend: `frontend/src/pages/analytics.js` (`exportCard()`, `exportExcel()`), keys `analytics.export*` in both dictionaries. The download uses `fetch` with the Bearer token and reads the filename from `Content-Disposition`; failures show a toast with the server message.

## Tests

`backend/tests/export.test.js` (5 tests): custom range with comparison, month/quarter/year/custom-custom ranges compared with the report, empty period, 403 cashier / 401 anonymous / 400 validation, isolation between businesses, large full-year export. `backend/tests/demo.test.js` also checks a 2025 export (7 sheets, figures equal to the Analytics report and SQL, historical HPP column, >5,000 transactions, >20 KB file) and demo/real isolation inside the workbook.

Manual verification (Playwright + Python): downloaded the June-2025 export with year-ago comparison from the running app; zip integrity, XML validity, 7 sheet names, number formats, frozen header rows, autofilters, and the Executive Summary values (revenue 17,509,500; COGS 5,432,672; gross 12,076,828; expenses 6,119,000; net 5,957,828; 447 transactions) matched the Analytics screen.
