// Data access for financial analytics and reports. All money is integer rupiah.
// Historical sales use only the snapshots stored on the sale line (unit_price_snapshot,
// hpp_snapshot); current ingredient prices are never used to recalculate past profit.

export function salesAggregate(db, businessId, from, to) {
  const r = db
    .prepare(
      `SELECT COUNT(*) AS transaction_count,
              COALESCE(SUM(total), 0) AS revenue,
              COALESCE(SUM(subtotal), 0) AS subtotal,
              COALESCE(SUM(discount_total), 0) AS discount_total,
              COALESCE(SUM(CASE WHEN is_paid = 1 THEN total ELSE 0 END), 0) AS paid_revenue,
              COALESCE(SUM(CASE WHEN is_paid = 0 THEN total ELSE 0 END), 0) AS unpaid_revenue,
              COALESCE(SUM(CASE WHEN is_paid = 1 AND payment_method = 'cash' THEN total ELSE 0 END), 0) AS cash_revenue,
              COALESCE(SUM(CASE WHEN is_paid = 1 AND payment_method IN ('qris','transfer','other') THEN total ELSE 0 END), 0) AS non_cash_revenue
       FROM transactions
       WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'completed'`
    )
    .get(businessId, from, to);
  return {
    transaction_count: Number(r.transaction_count),
    revenue: Number(r.revenue),
    subtotal: Number(r.subtotal),
    discount_total: Number(r.discount_total),
    paid_revenue: Number(r.paid_revenue),
    unpaid_revenue: Number(r.unpaid_revenue),
    cash_revenue: Number(r.cash_revenue),
    non_cash_revenue: Number(r.non_cash_revenue),
  };
}

export function cogsAggregate(db, businessId, from, to) {
  const r = db
    .prepare(
      `SELECT COALESCE(SUM(ROUND(ti.hpp_snapshot * ti.qty)), 0) AS cogs,
              COALESCE(SUM(ti.qty), 0) AS items_sold
       FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'`
    )
    .get(businessId, from, to);
  return { cogs: Number(r.cogs), items_sold: Number(r.items_sold) };
}

export function expenseAggregate(db, businessId, from, to) {
  const r = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS total,
              COALESCE(SUM(CASE WHEN paid_from = 'till' THEN amount ELSE 0 END), 0) AS cash_expenses
       FROM expenses WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'recorded'`
    )
    .get(businessId, from, to);
  return { total: Number(r.total), cash_expenses: Number(r.cash_expenses) };
}

export function voidedCount(db, businessId, from, to) {
  const r = db
    .prepare("SELECT COUNT(*) AS n FROM transactions WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'voided'")
    .get(businessId, from, to);
  return Number(r.n);
}

export function dailySeries(db, businessId, from, to) {
  const sales = db
    .prepare(
      `SELECT business_date AS date, COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS transactions
       FROM transactions WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'completed'
       GROUP BY business_date`
    )
    .all(businessId, from, to);
  const cogs = db
    .prepare(
      `SELECT t.business_date AS date, COALESCE(SUM(ROUND(ti.hpp_snapshot * ti.qty)), 0) AS cogs, COALESCE(SUM(ti.qty), 0) AS items_sold
       FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY t.business_date`
    )
    .all(businessId, from, to);
  const expenses = db
    .prepare(
      `SELECT business_date AS date, COALESCE(SUM(amount), 0) AS operating_expenses
       FROM expenses WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'recorded'
       GROUP BY business_date`
    )
    .all(businessId, from, to);
  const map = new Map();
  const row = (date) => {
    if (!map.has(date)) map.set(date, { date, revenue: 0, cogs: 0, operating_expenses: 0, transactions: 0, items_sold: 0 });
    return map.get(date);
  };
  for (const r of sales) {
    const d = row(r.date);
    d.revenue = Number(r.revenue);
    d.transactions = Number(r.transactions);
  }
  for (const r of cogs) {
    const d = row(r.date);
    d.cogs = Number(r.cogs);
    d.items_sold = Number(r.items_sold);
  }
  for (const r of expenses) row(r.date).operating_expenses = Number(r.operating_expenses);
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function topProducts(db, businessId, from, to, limit = 10) {
  return db
    .prepare(
      `SELECT ti.product_id, MAX(ti.name_snapshot) AS name, SUM(ti.qty) AS qty_sold,
              SUM(ti.line_total) AS revenue, SUM(ROUND(ti.hpp_snapshot * ti.qty)) AS cogs,
              SUM(ti.line_total - ROUND(ti.hpp_snapshot * ti.qty)) AS gross_profit
       FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY ti.product_id ORDER BY gross_profit DESC LIMIT ?`
    )
    .all(businessId, from, to, limit)
    .map((r) => ({
      ...r,
      qty_sold: Number(r.qty_sold),
      revenue: Number(r.revenue),
      cogs: Number(r.cogs),
      gross_profit: Number(r.gross_profit),
    }));
}

// ---------- Detailed export queries (same status/business-date rules as the analytics aggregates) ----------
export function exportTransactions(db, businessId, from, to) {
  return db
    .prepare(
      `SELECT t.id, t.business_date, t.receipt_no, t.payment_method, t.status, t.is_paid,
              t.subtotal, t.discount_total, t.total, t.amount_paid, t.change, t.note, u.name AS cashier
       FROM transactions t LEFT JOIN users u ON u.id = t.created_by
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'
       ORDER BY t.business_date, t.receipt_no`
    )
    .all(businessId, from, to);
}

export function exportSaleItems(db, businessId, from, to) {
  return db
    .prepare(
      `SELECT t.business_date, t.receipt_no, ti.name_snapshot AS product, ti.qty,
              ti.unit_price_snapshot, ti.hpp_snapshot, ti.line_total,
              ROUND(ti.hpp_snapshot * ti.qty) AS cogs
       FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'
       ORDER BY t.business_date, t.receipt_no, ti.rowid`
    )
    .all(businessId, from, to);
}

export function exportExpenses(db, businessId, from, to) {
  return db
    .prepare(
      `SELECT e.business_date, COALESCE(c.name, 'Uncategorized') AS category, e.note, e.amount, e.paid_from, e.status
       FROM expenses e LEFT JOIN categories c ON c.id = e.category_id
       WHERE e.business_id = ? AND e.business_date BETWEEN ? AND ? AND e.status = 'recorded'
       ORDER BY e.business_date, e.created_at`
    )
    .all(businessId, from, to);
}

// Every product with sales in the period (no LIMIT), ordered by gross profit.
export function productPerformance(db, businessId, from, to) {
  return db
    .prepare(
      `SELECT ti.product_id, MAX(ti.name_snapshot) AS name, SUM(ti.qty) AS qty_sold,
              SUM(ti.line_total) AS revenue, SUM(ROUND(ti.hpp_snapshot * ti.qty)) AS cogs,
              SUM(ti.line_total - ROUND(ti.hpp_snapshot * ti.qty)) AS gross_profit
       FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY ti.product_id
       ORDER BY gross_profit DESC, name COLLATE NOCASE`
    )
    .all(businessId, from, to)
    .map((r) => ({
      product_id: r.product_id,
      name: r.name,
      qty_sold: Number(r.qty_sold),
      revenue: Number(r.revenue),
      cogs: Number(r.cogs),
      gross_profit: Number(r.gross_profit),
    }));
}

export function expensesByCategory(db, businessId, from, to) {
  return db
    .prepare(
      `SELECT COALESCE(c.name, 'Tanpa kategori') AS category, COALESCE(SUM(e.amount), 0) AS total
       FROM expenses e LEFT JOIN categories c ON c.id = e.category_id
       WHERE e.business_id = ? AND e.business_date BETWEEN ? AND ? AND e.status = 'recorded'
       GROUP BY c.name ORDER BY total DESC`
    )
    .all(businessId, from, to)
    .map((r) => ({ ...r, total: Number(r.total) }));
}
