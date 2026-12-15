// Reports routes (classic 7/30-day summary, CSV export, dashboard).
// SQL lives in repositories/analyticsRepository.js and services/reportService.js.
import { businessDate } from "../lib/dates.js";
import { lowStock, expiringLots } from "../lib/stock.js";
import * as v from "../lib/validate.js";
import { getBusiness, rangeFromQuery, resolveOutlet } from "../services.js";
import { requireBusiness } from "./auth.js";
import { summary, topProducts, byDay, expensesByCategory } from "../services/reportService.js";

function csvEscape(value) {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
function toCsv(rows) {
  return "\uFEFF" + rows.map((r) => r.map(csvEscape).join(",")).join("\r\n") + "\r\n";
}

export function registerReportRoutes(router) {
  router.add(
    "GET",
    "/v1/reports/summary",
    ({ db, query, session }) => {
      const businessId = requireBusiness(session);
      const { from, to } = rangeFromQuery(query, { defaultDays: 6 });
      const s = summary(db, businessId, from, to);
      return {
        body: {
          summary: s,
          top_products: topProducts(db, businessId, from, to),
          by_day: byDay(db, businessId, from, to),
          expenses_by_category: expensesByCategory(db, businessId, from, to),
        },
      };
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
      return {
        __text: toCsv(rows),
        status: 200,
        headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="umkm-os-${type}-${from}-${to}.csv"` },
      };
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
