// Shared reporting service used by the classic reports API, dashboard, insights and analytics.
import {
  salesAggregate,
  cogsAggregate,
  expenseAggregate,
  dailySeries,
  topProducts as repoTopProducts,
  expensesByCategory as repoExpensesByCategory,
} from "../repositories/analyticsRepository.js";

export const PROFIT_NOTE =
  "Estimasi laba = penjualan - HPP barang terjual - pengeluaran tercatat. Biaya bersama di luar itu belum dihitung.";

// Classic summary shape (kept for existing clients). Net profit is called estimated_profit here.
export function summary(db, businessId, from, to) {
  const s = salesAggregate(db, businessId, from, to);
  const c = cogsAggregate(db, businessId, from, to);
  const e = expenseAggregate(db, businessId, from, to);
  const grossProfit = s.revenue - c.cogs;
  return {
    from,
    to,
    transaction_count: s.transaction_count,
    sales_total: s.revenue,
    discount_total: s.discount_total,
    paid_total: s.paid_revenue,
    unpaid_total: s.unpaid_revenue,
    cash_sales: s.cash_revenue,
    non_cash_sales: s.non_cash_revenue,
    cogs_total: c.cogs,
    gross_profit: grossProfit,
    expenses_total: e.total,
    estimated_profit: grossProfit - e.total,
    cash_expenses: e.cash_expenses,
    net_cash_flow: s.cash_revenue - e.cash_expenses,
    profit_note: PROFIT_NOTE,
  };
}

export function topProducts(db, businessId, from, to, limit = 10) {
  return repoTopProducts(db, businessId, from, to, limit);
}

export function expensesByCategory(db, businessId, from, to) {
  return repoExpensesByCategory(db, businessId, from, to);
}

export function byDay(db, businessId, from, to) {
  return dailySeries(db, businessId, from, to).map((d) => {
    const gross = d.revenue - d.cogs;
    return {
      date: d.date,
      sales: d.revenue,
      transactions: d.transactions,
      cogs: d.cogs,
      expenses: d.operating_expenses,
      gross_profit: gross,
      estimated_profit: gross - d.operating_expenses,
    };
  });
}
