export function stockOnHand(db, businessId, productId) {
  const row = db
    .prepare("SELECT COALESCE(SUM(qty_delta), 0) AS qty FROM inventory_movements WHERE business_id = ? AND product_id = ?")
    .get(businessId, productId);
  return Number(row.qty);
}

export function stockLevels(db, businessId) {
  const rows = db.prepare("SELECT product_id, SUM(qty_delta) AS qty FROM inventory_movements WHERE business_id = ? GROUP BY product_id").all(businessId);
  return new Map(rows.map((r) => [r.product_id, Number(r.qty)]));
}

export function lowStock(db, businessId) {
  return db
    .prepare(
      `SELECT p.id, p.name, p.unit, p.min_stock, COALESCE(SUM(m.qty_delta), 0) AS qty_on_hand
       FROM products p
       LEFT JOIN inventory_movements m ON m.product_id = p.id AND m.business_id = p.business_id
       WHERE p.business_id = ? AND p.active = 1 AND (p.kind = 'ingredient' OR p.track_stock = 1)
       GROUP BY p.id
       HAVING qty_on_hand <= p.min_stock
       ORDER BY p.name`
    )
    .all(businessId)
    .map((r) => ({ ...r, qty_on_hand: Number(r.qty_on_hand) }));
}

// Open purchase lots (stock-in with expiry date), oldest expiry first.
export function expiringLots(db, businessId, withinDays = 7, today = null) {
  const base = today || new Date().toISOString().slice(0, 10);
  const d = new Date(`${base}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + withinDays);
  const limit = d.toISOString().slice(0, 10);
  return db
    .prepare(
      `SELECT m.id, m.product_id, p.name, p.unit, m.qty_delta AS qty, m.expires_at, m.business_date
       FROM inventory_movements m JOIN products p ON p.id = m.product_id
       WHERE m.business_id = ? AND m.type = 'purchase' AND m.expires_at IS NOT NULL AND m.expires_at <= ?
       ORDER BY m.expires_at ASC`
    )
    .all(businessId, limit)
    .map((r) => ({ ...r, qty: Number(r.qty), days_left: Math.round((new Date(`${r.expires_at}T00:00:00Z`) - new Date(`${base}T00:00:00Z`)) / 86400000) }));
}
