# USER JOURNEYS

**Status:** Written to match v0.1. UI is the mobile-first web client at `/`.

## J1 — First days (onboarding)

1. Open app -> Daftar: name, phone, PIN.
2. Masuk -> onboarding: business name, sector, timezone, day-start hour, address (optional).
3. App creates business, "Outlet Utama", default product categories (Makanan, Minuman), default expense categories (Bahan Baku, Gaji, Listrik & Air, Sewa, Lainnya).
4. Owner adds products (Produk > Tambah produk) and ingredients (Produk > Bahan > Tambah bahan) or starts with fixed HPP.

## J2 — Recipe and daily HPP

1. Produk > Resep: choose ingredients and qty, set yield and waste %.
2. Server computes HPP = (base cost × (1 + waste%)) ÷ yield, stores `computed_hpp`.
3. When an ingredient purchase changes `cost_per_unit`, HPP is recalculated on next read.
4. Product card shows price, HPP, margin, and the note that shared costs are not included.

## J3 — Rush-hour sale (cashier)

1. Catat > Jual: tap product tiles, adjust quantity with − / +.
2. Optional discount, choose method (Tunai, QRIS, Transfer, Lainnya, Belum bayar).
3. For cash: enter money received or tap "Uang pas"; change is shown.
4. Simpan penjualan -> receipt number, total, paid, change. Stock is deducted from the recipe or tracked product.
5. Result: one sale record with HPP snapshot; one deduplication key so a double tap cannot create two sales.

## J4 — Expense

1. Catat > Pengeluaran: amount, category, paid-from (kas laci or other), note.
2. Expenses paid from the drawer reduce expected cash at closing. Other-source expenses reduce profit but not the drawer.

## J5 — Ingredient purchase and low stock

1. Catat > Bahan Masuk (or Produk > Bahan > Beli): qty, unit (g/kg, ml/l, pcs...), total cost, optional expiry date.
2. App converts to the base unit, computes cost per unit, updates ingredient cost, records a stock lot.
3. Low stock appears on Beranda when stock ≤ minimum; expiring lots appear in Laporan > Stok mati.

## J6 — Daily closing

1. Usaha > Tutup buku: preview shows opening cash (last counted cash), cash sales, cash expenses, expected cash.
2. Owner or cashier enters counted cash in the drawer.
3. If counted ≠ expected, a note is required. Difference is stored; above tolerance (default Rp 10.000) Guardian raises an alert insight.
4. The day is locked: new sales or expenses on that date are rejected.

## J7 — Review and act

1. Beranda: estimated profit today, drawer estimate, unpaid total, insight cards, low stock, recent sales with void (owner).
2. Laporan: 7/30-day summary, top products, expense by category, CSV, insights, dead stock, Copilot questions, Simulator.
3. Void a same-day sale: owner only, reason required, stock restored, audit entry written.
4. Staff: owner adds a cashier in Usaha > Staf / kasir. Cashier can sell, add expenses, close the day; cannot view reports or insights, edit products, void sales, or manage settings.
