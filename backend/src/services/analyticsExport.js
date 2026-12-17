// Financial Analytics Excel export.
// The single source of truth is buildAnalyticsReport() (the same function used by
// GET /v1/analytics/report) plus detail queries with identical filters:
//   - completed sales only (voided excluded), recorded expenses only (voided excluded)
//   - business_date BETWEEN period_a.from AND period_a.to (business timezone dates)
//   - historical HPP snapshots from transaction_items (never current ingredient prices)
//   - every query is scoped by business_id
// Detail sheets are built from the same period A range. The Sales Items and Product
// Performance sheets show revenue before transaction-level discounts (sum of line totals),
// which is stated in their notes; the Executive Summary uses the Analytics revenue (after discounts).
import { buildAnalyticsReport } from "./analyticsService.js";
import { exportTransactions, exportSaleItems, exportExpenses, productPerformance } from "../repositories/analyticsRepository.js";
import { buildXlsx } from "../lib/xlsx.js";

const PERIOD_LABELS = {
  day: "Daily",
  week: "Weekly",
  month: "Monthly",
  quarter: "Quarterly",
  year: "Yearly",
  custom: "Custom range",
};

const PAYMENT_LABELS = {
  cash: "Cash",
  qris: "QRIS",
  transfer: "Transfer",
  other: "Other",
  unpaid: "Unpaid",
};

const pctFraction = (value) => (value === null || value === undefined ? "n/a" : Math.round(value * 10) / 1000);
const moneyCell = (value) => ({ v: value, style: "money" });
const intCell = (value) => ({ v: value, style: "int" });
const pctCell = (value) => ({ v: value, style: "pct" });
const decCell = (value) => ({ v: value, style: "decimal" });
const dateCell = (value) => ({ v: value, style: "date" });

function rangeText(range) {
  return range ? `${range.from} to ${range.to} (${range.days ?? "?"} days)` : "Not available";
}

export function analyticsExportFilename(report) {
  const a = report.period_a;
  const b = report.period_b;
  return `UMKM-OS-Analytics-${a.from}-to-${a.to}${b ? `-vs-${b.from}-to-${b.to}` : ""}.xlsx`;
}

export function buildAnalyticsWorkbook(db, businessId, business, input, now = new Date()) {
  const report = buildAnalyticsReport(db, businessId, business, input, now);
  const a = report.summary;
  const b = report.comparison_summary;
  const { from, to } = report.period_a;
  const periodLabel = PERIOD_LABELS[report.period] || report.period;
  const businessName = business.name;
  const generated = report.generated_at;
  const generatedDisplay = `${generated.slice(0, 10)} ${generated.slice(11, 19)} UTC`;
  const stamp = `${businessName} • Period A: ${rangeText(report.period_a)}${report.period_b ? ` • Period B: ${rangeText(report.period_b)}` : ""} • Timezone ${business.timezone} • Currency IDR • Generated ${generatedDisplay}`;
  const commonNotes = [
    "Voided sales and voided expenses are excluded from every figure, matching the Analytics screen.",
    "COGS uses the historical HPP snapshot stored on each sale line at the time of sale; current product costs are never applied to past sales.",
    "Net Profit = Revenue - COGS - Operating Expenses. Profit Margin = Net Profit / Revenue.",
  ];
  const sheets = [];

  // ---------- 1. Executive Summary ----------
  const summaryRows = [
    ["Business", businessName],
    ["Reporting Period", `${a.from} to ${a.to} (${periodLabel}, ${report.period_a.days} days)`],
    ["Period Start", dateCell(a.from)],
    ["Period End", dateCell(a.to)],
    ["Comparison Period", report.period_b ? `${report.period_b.from} to ${report.period_b.to} (${report.period_b.days} days)` : "Not selected"],
    ["Timezone", business.timezone],
    ["Currency", business.currency || "IDR"],
    ["Total Revenue", moneyCell(a.revenue)],
    ["Cost of Goods Sold (COGS)", moneyCell(a.cogs)],
    ["Gross Profit", moneyCell(a.gross_profit)],
    ["Operating Expenses", moneyCell(a.operating_expenses)],
    ["Net Profit", moneyCell(a.net_profit)],
    ["Profit Margin", pctCell(pctFraction(a.profit_margin_pct))],
    ["Gross Margin", pctCell(pctFraction(a.gross_margin_pct))],
    ["Transaction Count", intCell(a.transaction_count)],
    ["Average Transaction Value", moneyCell(a.average_transaction)],
    ["Items Sold", decCell(a.items_sold)],
    ["Discounts", moneyCell(a.discount_total)],
    ["Paid Revenue", moneyCell(a.paid_revenue)],
    ["Unpaid Revenue", moneyCell(a.unpaid_revenue)],
    ["Voided Transactions (excluded)", intCell(a.voided_count)],
    ["Export Timestamp (UTC)", generated],
  ];
  const summaryNotes = [...commonNotes];
  if (a.is_empty) summaryNotes.unshift("No completed transactions or recorded expenses exist in the selected period. Detail sheets are omitted.");
  if (report.period_b && b && b.is_empty && !a.is_empty) summaryNotes.push("The comparison period has no recorded transactions or expenses; its values are zero.");
  sheets.push({
    name: "Executive Summary",
    title: "Financial Analytics — Executive Summary",
    subtitle: stamp,
    columns: [
      { header: "Metric", width: 34, type: "text" },
      { header: "Value", width: 62, type: "text" },
    ],
    rows: summaryRows,
    notes: summaryNotes,
    autoFilter: false,
  });

  // ---------- 2. Daily Breakdown ----------
  const dailyRows = (report.by_day || []).filter((d) => d.has_data);
  if (dailyRows.length > 0) {
    sheets.push({
      name: "Daily Breakdown",
      title: "Daily Breakdown",
      subtitle: `${businessName} • ${rangeText(report.period_a)} • Days with transactions or expenses only`,
      columns: [
        { header: "Date", width: 13, type: "date" },
        { header: "Revenue", width: 16, type: "money" },
        { header: "COGS", width: 16, type: "money" },
        { header: "Gross Profit", width: 16, type: "money" },
        { header: "Expenses", width: 16, type: "money" },
        { header: "Net Profit", width: 16, type: "money" },
        { header: "Transactions", width: 13, type: "int" },
        { header: "Profit Margin", width: 14, type: "pct" },
      ],
      rows: dailyRows.map((d) => [
        d.date,
        d.revenue,
        d.cogs,
        d.gross_profit,
        d.operating_expenses,
        d.net_profit,
        d.transactions,
        d.revenue > 0 ? pctFraction((d.net_profit / d.revenue) * 100) : "n/a",
      ]),
      totals: ["Total", a.revenue, a.cogs, a.gross_profit, a.operating_expenses, a.net_profit, a.transaction_count, pctCell(pctFraction(a.profit_margin_pct))],
      notes: [
        "Profit Margin is blank (n/a) on days with no revenue.",
        ...commonNotes,
      ],
    });
  }

  // ---------- 3. Transactions ----------
  const txRows = a.transaction_count > 0 ? exportTransactions(db, businessId, from, to) : [];
  if (txRows.length > 0) {
    sheets.push({
      name: "Transactions",
      title: "Transactions",
      subtitle: `${businessName} • ${rangeText(report.period_a)} • Completed transactions only`,
      columns: [
        { header: "Transaction ID", width: 38, type: "text" },
        { header: "Date", width: 13, type: "date" },
        { header: "Transaction No", width: 20, type: "text" },
        { header: "Payment Method", width: 15, type: "text" },
        { header: "Status", width: 12, type: "text" },
        { header: "Payment Status", width: 14, type: "text" },
        { header: "Subtotal", width: 15, type: "money" },
        { header: "Discount", width: 13, type: "money" },
        { header: "Total", width: 15, type: "money" },
        { header: "Amount Paid", width: 15, type: "money" },
        { header: "Change", width: 12, type: "money" },
        { header: "Cashier", width: 18, type: "text" },
        { header: "Note", width: 26, type: "text" },
      ],
      rows: txRows.map((t) => [
        t.id,
        t.business_date,
        t.receipt_no,
        PAYMENT_LABELS[t.payment_method] || t.payment_method,
        "Completed",
        t.is_paid ? "Paid" : "Unpaid",
        Number(t.subtotal),
        Number(t.discount_total),
        Number(t.total),
        Number(t.amount_paid),
        Number(t.change),
        t.cashier || "",
        t.note || "",
      ]),
      totals: [
        "Total",
        "",
        `${txRows.length} transactions`,
        "",
        "",
        "",
        moneyCell(a.subtotal),
        moneyCell(a.discount_total),
        moneyCell(a.revenue),
        moneyCell(txRows.reduce((s, t) => s + Number(t.amount_paid), 0)),
        moneyCell(txRows.reduce((s, t) => s + Number(t.change), 0)),
        "",
        "",
      ],
      notes: [
        `Voided transactions in this period are excluded from this sheet (${a.voided_count} voided).`,
        "Transaction totals include unpaid sales. Cash change is not revenue.",
      ],
    });
  }

  // ---------- 4. Sales Items ----------
  const itemRows = a.items_sold > 0 ? exportSaleItems(db, businessId, from, to) : [];
  if (itemRows.length > 0) {
    const itemCogs = itemRows.reduce((s, it) => s + Number(it.cogs), 0);
    const itemRevenue = itemRows.reduce((s, it) => s + Number(it.line_total), 0);
    const itemQty = itemRows.reduce((s, it) => s + Number(it.qty), 0);
    sheets.push({
      name: "Sales Items",
      title: "Sales Items",
      subtitle: `${businessName} • ${rangeText(report.period_a)} • Completed sales only • Historical HPP snapshot per unit`,
      columns: [
        { header: "Date", width: 13, type: "date" },
        { header: "Transaction No", width: 20, type: "text" },
        { header: "Product", width: 26, type: "text" },
        { header: "Quantity", width: 11, type: "decimal" },
        { header: "Selling Price", width: 15, type: "money" },
        { header: "Line Discount", width: 13, type: "money" },
        { header: "Historical HPP (unit)", width: 18, type: "money" },
        { header: "COGS", width: 15, type: "money" },
        { header: "Revenue", width: 15, type: "money" },
        { header: "Gross Profit", width: 15, type: "money" },
      ],
      rows: itemRows.map((it) => [
        it.business_date,
        it.receipt_no,
        it.product,
        Number(it.qty),
        Number(it.unit_price_snapshot),
        0,
        Number(it.hpp_snapshot),
        Number(it.cogs),
        Number(it.line_total),
        Number(it.line_total) - Number(it.cogs),
      ]),
      totals: [
        "Total",
        `${itemRows.length} lines`,
        "",
        decCell(Math.round(itemQty * 1000) / 1000),
        "",
        "",
        "",
        moneyCell(itemCogs),
        moneyCell(itemRevenue),
        moneyCell(itemRevenue - itemCogs),
      ],
      notes: [
        "Revenue and Gross Profit in this sheet are line totals before transaction-level discounts. Transaction-level discounts are listed in the Transactions sheet and subtracted in the Executive Summary revenue.",
        "Line discount is always 0 because the application records discounts per transaction, not per line; discounts are not allocated to lines.",
        "Historical HPP is the hpp_snapshot saved on each sale line. It is not recalculated from current ingredient prices.",
        "Gross Profit = Revenue - COGS. Totals may differ from the Executive Summary by the transaction discount amount and by rounding per line.",
      ],
    });
  }

  // ---------- 5. Expenses ----------
  const expRows = exportExpenses(db, businessId, from, to);
  if (expRows.length > 0) {
    sheets.push({
      name: "Expenses",
      title: "Operating Expenses",
      subtitle: `${businessName} • ${rangeText(report.period_a)} • Recorded expenses only`,
      columns: [
        { header: "Date", width: 13, type: "date" },
        { header: "Category", width: 20, type: "text" },
        { header: "Description", width: 36, type: "text" },
        { header: "Amount", width: 15, type: "money" },
        { header: "Paid From", width: 15, type: "text" },
        { header: "Status", width: 12, type: "text" },
      ],
      rows: expRows.map((e) => [
        e.business_date,
        e.category,
        e.note || "",
        Number(e.amount),
        e.paid_from === "till" ? "Cash (till)" : "Other",
        "Recorded",
      ]),
      totals: ["Total", `${expRows.length} expenses`, "", moneyCell(a.operating_expenses), "", ""],
      notes: [
        "Voided expenses are excluded from this sheet and from Operating Expenses.",
        "Paid From = Cash (till) means cash taken from the drawer; Other means paid from outside the drawer.",
      ],
    });
  }

  // ---------- 6. Product Performance ----------
  const perf = a.transaction_count > 0 ? productPerformance(db, businessId, from, to) : [];
  if (perf.length > 0) {
    const totalRevenue = perf.reduce((s, p) => s + p.revenue, 0);
    const totalCogs = perf.reduce((s, p) => s + p.cogs, 0);
    const totalGp = perf.reduce((s, p) => s + p.gross_profit, 0);
    const totalQty = perf.reduce((s, p) => s + p.qty_sold, 0);
    sheets.push({
      name: "Product Performance",
      title: "Product Performance",
      subtitle: `${businessName} • ${rangeText(report.period_a)} • Ranked by gross profit`,
      columns: [
        { header: "Rank", width: 7, type: "int" },
        { header: "Product", width: 28, type: "text" },
        { header: "Quantity Sold", width: 13, type: "decimal" },
        { header: "Revenue", width: 16, type: "money" },
        { header: "HPP", width: 16, type: "money" },
        { header: "Gross Profit", width: 16, type: "money" },
        { header: "Profit Contribution", width: 16, type: "pct" },
        { header: "Revenue Share", width: 14, type: "pct" },
        { header: "Sales Performance", width: 24, type: "text" },
      ],
      rows: perf.map((p, i) => [
        i + 1,
        p.name,
        p.qty_sold,
        p.revenue,
        p.cogs,
        p.gross_profit,
        totalGp > 0 ? pctFraction((p.gross_profit / totalGp) * 100) : "n/a",
        totalRevenue > 0 ? pctFraction((p.revenue / totalRevenue) * 100) : "n/a",
        p.gross_profit < 0 ? "Loss-making" : i < 3 ? "Top 3 by gross profit" : "Positive gross profit",
      ]),
      totals: [
        "Total",
        `${perf.length} products`,
        decCell(Math.round(totalQty * 1000) / 1000),
        moneyCell(totalRevenue),
        moneyCell(totalCogs),
        moneyCell(totalGp),
        totalGp > 0 ? pctCell(1) : "n/a",
        totalRevenue > 0 ? pctCell(1) : "n/a",
        "",
      ],
      notes: [
        "Revenue is the sum of line totals before transaction-level discounts; Profit Contribution uses gross profit only.",
        "Profit Contribution = product gross profit / total gross profit of all products in the period (n/a when total gross profit is zero or negative).",
        "Sales Performance: Top 3 by gross profit, Positive gross profit, or Loss-making (gross profit below zero).",
        "HPP uses the historical HPP snapshot stored on each sale line.",
      ],
    });
  }

  // ---------- 7. Period Comparison ----------
  const comparisonRows = [];
  const comparisonNotes = [];
  if (report.period_b && b && report.changes) {
    const c = report.changes;
    const row = (metric, av, bv, change, kind) => {
      const style = kind === "money" ? "money" : kind === "int" ? "int" : "pct";
      let diff;
      if (kind === "pct") {
        const dpp = change && change.delta_pp !== null && change.delta_pp !== undefined ? change.delta_pp : null;
        diff = dpp === null ? "n/a" : `${dpp > 0 ? "+" : ""}${dpp} pp`;
      } else {
        diff = change ? change.delta : null;
      }
      const pct = kind === "pct" || !change || change.pct === null || change.pct === undefined ? "n/a" : pctFraction(change.pct);
      return [
        metric,
        av === null || av === undefined ? "n/a" : { v: kind === "pct" ? pctFraction(av) : av, style },
        bv === null || bv === undefined ? "n/a" : { v: kind === "pct" ? pctFraction(bv) : bv, style },
        typeof diff === "number" ? { v: diff, style } : diff,
        typeof pct === "number" ? { v: pct, style: "pct" } : "n/a",
      ];
    };
    comparisonRows.push(row("Revenue", a.revenue, b.revenue, c.revenue, "money"));
    comparisonRows.push(row("COGS", a.cogs, b.cogs, c.cogs, "money"));
    comparisonRows.push(row("Gross Profit", a.gross_profit, b.gross_profit, c.gross_profit, "money"));
    comparisonRows.push(row("Operating Expenses", a.operating_expenses, b.operating_expenses, c.operating_expenses, "money"));
    comparisonRows.push(row("Net Profit", a.net_profit, b.net_profit, c.net_profit, "money"));
    comparisonRows.push(row("Profit Margin", a.profit_margin_pct, b.profit_margin_pct, c.profit_margin_pct, "pct"));
    comparisonRows.push(row("Gross Margin", a.gross_margin_pct, b.gross_margin_pct, c.gross_margin_pct, "pct"));
    comparisonRows.push(row("Transaction Count", a.transaction_count, b.transaction_count, c.transaction_count, "int"));
    comparisonRows.push(row("Average Transaction", a.average_transaction, b.average_transaction, c.average_transaction, "money"));
    comparisonRows.push(row("Discounts", a.discount_total, b.discount_total, c.discount_total, "money"));
    comparisonRows.push(row("Unpaid Revenue", a.unpaid_revenue, b.unpaid_revenue, c.unpaid_revenue, "money"));
    comparisonNotes.push("Comparison type: " + (report.comparison === "year_ago" ? "Year ago (same period last year)" : report.comparison === "custom" ? "Custom comparison range" : "Previous period"));
    comparisonNotes.push("Difference for margin rows is in percentage points (pp). Change % is not available when the comparison value is 0.");
    if (a.is_empty) comparisonNotes.push("No data was recorded in the current period.");
    if (b.is_empty) comparisonNotes.push("No data was recorded in the comparison period; comparison values are zero and labelled n/a where a percentage cannot be calculated.");
    if (report.comparison === "previous" && report.period_a.to >= report.anchor && report.period_a.days > 1) {
      comparisonNotes.push("A partial period is compared with the same elapsed number of days in the reference period.");
    }
  } else {
    comparisonNotes.push("No comparison period is available for this export.");
  }
  sheets.push({
    name: "Period Comparison",
    title: "Period Comparison",
    subtitle: `${businessName} • Current: ${rangeText(report.period_a)} • Comparison: ${report.period_b ? rangeText(report.period_b) : "Not available"}`,
    columns: [
      { header: "Metric", width: 24, type: "text" },
      { header: "Current Period", width: 18, type: "text" },
      { header: "Comparison Period", width: 18, type: "text" },
      { header: "Difference", width: 16, type: "text" },
      { header: "Change (%)", width: 13, type: "text" },
    ],
    rows: comparisonRows,
    notes: comparisonNotes,
    autoFilter: false,
  });

  const buffer = buildXlsx({ sheets, title: `UMKM OS — Financial Analytics — ${businessName}`, creator: "UMKM OS", createdAt: now });
  return { buffer, filename: analyticsExportFilename(report), report };
}
