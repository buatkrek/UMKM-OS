import { businessDate } from "../lib/dates.js";
import { lowStock, expiringLots } from "../lib/stock.js";
import * as v from "../lib/validate.js";
import { getBusiness, rangeFromQuery, resolveOutlet } from "../services.js";
import { requireBusiness } from "./auth.js";

function csvEscape(value) {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
function toCsv(rows) {
  return "\uFEFF" + rows.map((r) => r.map(csvEscape).join(",")).join("\r\n") + "\r\n";
}

export function summary(db, businessId, from, to) {
  const sales = db
    .prepare(
      `SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS total, COALESCE(SUM(discount_total), 0) AS discount_total,
              COALESCE(SUM(CASE WHEN is_paid = 1 THEN total ELSE 0 END), 0) AS paid_total,
              COALESCE(SUM(CASE WHEN is_paid = 0 THEN total ELSE 0 END), 0) AS unpaid_total,
              COALESCE(SUM(CASE WHEN is_paid = 1 AND payment_method = 'cash' THEN total ELSE 0 END), 0) AS cash_sales,
              COALESCE(SUM(CASE WHEN is_paid = 1 AND payment_method IN ('qris','transfer','other') THEN total ELSE 0 END), 0) AS non_cash_sales
       FROM transactions WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'completed'`
    )
    .get(businessId, from, to);
  const cogs = db
    .prepare(
      `SELECT COALESCE(SUM(ROUND(ti.hpp_snapshot * ti.qty)), 0) AS cogs
       FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'`
    )
    .get(businessId, from, to);
  const exp = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS total,
              COALESCE(SUM(CASE WHEN paid_from = 'till' THEN amount ELSE 0 END), 0) AS cash_expenses
       FROM expenses WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'recorded'`
    )
    .get(businessId, from, to);
  const salesTotal = Number(sales.total);
  const cogsTotal = Number(cogs.cogs);
  const grossProfit = salesTotal - cogsTotal;
  const expensesTotal = Number(exp.total);
  return {
    from,
    to,
    transaction_count: Number(sales.n),
    sales_total: salesTotal,
    discount_total: Number(sales.discount_total),
    paid_total: Number(sales.paid_total),
    unpaid_total: Number(sales.unpaid_total),
    cash_sales: Number(sales.cash_sales),
    non_cash_sales: Number(sales.non_cash_sales),
    cogs_total: cogsTotal,
    gross_profit: grossProfit,
    expenses_total: expensesTotal,
    estimated_profit: grossProfit - expensesTotal,
    cash_expenses: Number(exp.cash_expenses),
    net_cash_flow: Number(sales.cash_sales) - Number(exp.cash_expenses),
    profit_note: "Estimasi laba = penjualan - HPP barang terjual - pengeluaran tercatat. Biaya bersama di luar itu belum dihitung.",
  };
}

function topProducts(db, businessId, from, to) {
  const rows = db
    .prepare(
      `SELECT ti.product_id, MAX(ti.name_snapshot) AS name, SUM(ti.qty) AS qty_sold,
              SUM(ti.line_total) AS revenue, SUM(ROUND(ti.hpp_snapshot * ti.qty)) AS cogs,
              SUM(ti.line_total - ROUND(ti.hpp_snapshot * ti.qty)) AS gross_profit
       FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY ti.product_id ORDER BY gross_profit DESC LIMIT 10`
    )
    .all(businessId, from, to)
    .map((r) => ({ ...r, qty_sold: Number(r.qty_sold), revenue: Number(r.revenue), cogs: Number(r.cogs), gross_profit: Number(r.gross_profit) }));
  return rows;
}

function byDay(db, businessId, from, to) {
  const s = db
    .prepare("SELECT business_date, COALESCE(SUM(total),0) AS sales, COUNT(*) AS n FROM transactions WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'completed' GROUP BY business_date")
    .all(businessId, from, to);
  const c = db
    .prepare("SELECT t.business_date AS business_date, COALESCE(SUM(ROUND(ti.hpp_snapshot * ti.qty)),0) AS cogs FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed' GROUP BY t.business_date")
    .all(businessId, from, to);
  const e = db
    .prepare("SELECT business_date, COALESCE(SUM(amount),0) AS expenses FROM expenses WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'recorded' GROUP BY business_date")
    .all(businessId, from, to);
  const map = new Map();
  for (const r of s) map.set(r.business_date, { date: r.business_date, sales: Number(r.sales), transactions: Number(r.n), cogs: 0, expenses: 0 });
  for (const r of c) { const d = map.get(r.business_date) || { date: r.business_date, sales: 0, transactions: 0, cogs: 0, expenses: 0 }; d.cogs = Number(r.cogs); map.set(r.business_date, d); }
  for (const r of e) { const d = map.get(r.business_date) || { date: r.business_date, sales: 0, transactions: 0, cogs: 0, expenses: 0 }; d.expenses = Number(r.expenses); map.set(r.business_date, d); }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ ...d, gross_profit: d.sales - d.cogs, estimated_profit: d.sales - d.cogs - d.expenses }));
}

export function registerReportRoutes(router) {
  router.add(
    "GET",
    "/v1/reports/summary",
    ({ db, query, session }) => {
      const businessId = requireBusiness(session);
      const { from, to } = rangeFromQuery(query, { defaultDays: 6 });
      const s = summary(db, businessId, from, to);
      const expensesByCategory = db
        .prepare(
          `SELECT COALESCE(c.name, 'Tanpa kategori') AS category, COALESCE(SUM(e.amount),0) AS total
           FROM expenses e LEFT JOIN categories c ON c.id = e.category_id
           WHERE e.business_id = ? AND e.business_date BETWEEN ? AND ? AND e.status = 'recorded'
           GROUP BY c.name ORDER BY total DESC`
        )
        .all(businessId, from, to)
        .map((r) => ({ ...r, total: Number(r.total) }));
      return { body: { summary: s, top_products: topProducts(db, businessId, from, to), by_day: byDay(db, businessId, from, to), expenses_by_category: expensesByCategory } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "GET",
    "/v1/reports/export.csv",
    ({ db, query, session }) => {
      const businessId = requireBusiness(session);
      const type = v.enumm(query.type || "sales", "Jenis ekspor", ["sales", "expenses", "products"]);
      const { from, to } = rangeFromQuery(query, { defaultDays: 29 });
      let rows;
      if (type === "sales") {
        rows = [["tanggal", "nomor_struk", "metode_bayar", "lunas", "status", "subtotal", "diskon", "total"]];
        for (const t of db.prepare("SELECT business_date, receipt_no, payment_method, is_paid, status, subtotal, discount_total, total FROM transactions WHERE business_id = ? AND business_date BETWEEN ? AND ? ORDER BY business_date, receipt_no").all(businessId, from, to)) {
          rows.push([t.business_date, t.receipt_no, t.payment_method, t.is_paid ? "ya" : "tidak", t.status, t.subtotal, t.discount_total, t.total]);
        }
      } else if (type === "expenses") {
        rows = [["tanggal", "kategori", "jumlah", "sumber_dana", "status", "catatan"]];
        for (const e of db.prepare("SELECT e.business_date, c.name AS category, e.amount, e.paid_from, e.status, e.note FROM expenses e LEFT JOIN categories c ON c.id = e.category_id WHERE e.business_id = ? AND e.business_date BETWEEN ? AND ? ORDER BY e.business_date").all(businessId, from, to)) {
          rows.push([e.business_date, e.category || "", e.amount, e.paid_from, e.status, e.note || ""]);
        }
      } else {
        rows = [["produk", "terjual", "omzet", "hpp", "laba_kotor"]];
        for (const p of topProducts(db, businessId, from, to)) rows.push([p.name, p.qty_sold, p.revenue, p.cogs, p.gross_profit]);
      }
      return { __text: toCsv(rows), status: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="umkm-os-${type}-${from}-${to}.csv"` } };
    },
    { roles: ["owner"] }
  );

  router.add("GET", "/v1/dashboard", ({ db, session }) => {
    const businessId = requireBusiness(session);
    const business = getBusiness(db, businessId);
    const today = businessDate(new Date(), business.timezone, business.day_start_hour);
    const yesterday = businessDate(new Date(Date.now() - 86400000), business.timezone, business.day_start_hour);
    const outletId = resolveOutlet(db, businessId, null);
    const todaySum = summary(db, businessId, today, today);
    const ySum = summary(db, businessId, yesterday, yesterday);
    const lastClosing = db.prepare("SELECT * FROM daily_closings WHERE outlet_id = ? AND business_date < ? ORDER BY business_date DESC LIMIT 1").get(outletId, today);
    const opening = lastClosing ? lastClosing.counted_cash : 0;
    const drawerExpected = opening + todaySum.cash_sales - todaySum.cash_expenses;
    const recent = db.prepare("SELECT * FROM transactions WHERE business_id = ? ORDER BY created_at DESC LIMIT 5").all(businessId);
    const bestToday = topProducts(db, businessId, today, today).slice(0, 3);
    return {
      body: {
        business_date: today,
        today: todaySum,
        yesterday: { sales_total: ySum.sales_total, estimated_profit: ySum.estimated_profit, transaction_count: ySum.transaction_count },
        drawer: { opening_cash: opening, cash_in: todaySum.cash_sales, cash_out: todaySum.cash_expenses, expected_cash: drawerExpected, closed_today: Boolean(db.prepare("SELECT 1 FROM daily_closings WHERE outlet_id = ? AND business_date = ?").get(outletId, today)) },
        best_sellers_today: bestToday,
        recent_transactions: recent.map((t) => ({ id: t.id, receipt_no: t.receipt_no, total: t.total, payment_method: t.payment_method, is_paid: Boolean(t.is_paid), status: t.status, created_at: t.created_at })),
        low_stock: lowStock(db, businessId),
        expiring_soon: expiringLots(db, businessId, 7, today),
      },
    };
  });
}
