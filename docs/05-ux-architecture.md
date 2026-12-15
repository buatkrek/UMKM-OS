# 05 — UX Architecture

Contents: information architecture, navigation map, core user journeys, screen specifications, design system direction.

## 1. Information Architecture

**Top-level structure (5 areas).**

| Area | Purpose |
|---|---|
| **Beranda** (Home) | Today's numbers, quick actions, insight cards |
| **Kasir** (Sell) | Point of sale |
| **Stok** (Stock) | Products and inventory |
| **Keuangan** (Money) | Expenses, closing, reports |
| **Lainnya** (More) | Business, staff, suppliers, sync, settings, help |

**Content map.**

- **Beranda:** Today summary. Quick actions: Jual, Catat Pengeluaran, Foto Struk, Tutup Buku. "Perlu perhatian" cards (low stock, closing not done, insights from Phase 3).
- **Kasir:** Product search and category grid, cart sheet, payment sheet, receipt.
- **Stok:** Product list with stock badges. Product detail with price, HPP, stock, movements. Add stock, stock opname, waste, alerts.
- **Keuangan:** Expense list and add form. Closing (today and history). Reports (sales, expenses, profit, top products). Trend.
- **Lainnya:** Business profile. Outlets (Phase 4). Staff (Phase 4). Suppliers (Phase 4). Business Passport (Phase 5). Subscription. Sync status. Notifications. Language and region. Help and tutorials. Data export. Privacy and consent. Log out.

**Rules.**

- Maximum 3 levels deep. Most tasks finish in 2.
- Categories beat search bars. Non-technical users tap words and pictures.
- One primary action per screen.
- Every risky action (void, lock, delete) needs a reason and writes an audit entry.

## 2. Application Navigation Map

```
App
├── Auth flow
│   ├── Splash → Session check
│   ├── Login (phone) → OTP → PIN create (first time)
│   ├── Onboarding wizard (new business): Name → Sector → Outlet → Hours
│   └── PIN unlock (returning)
├── Main (bottom navigation)
│   ├── Beranda
│   │   ├── Insight card detail (Phase 3)
│   │   ├── Quick action: Catat Pengeluaran → Expense form
│   │   ├── Quick action: Foto Struk → Camera → Confirm draft
│   │   ├── Quick action: Tutup Buku → Closing screen
│   │   └── Notification center
│   ├── Kasir
│   │   ├── Product grid / search
│   │   ├── Cart sheet (qty, discount)
│   │   ├── Payment sheet (cash / QRIS / transfer)
│   │   └── Receipt → Share / New sale
│   ├── Stok
│   │   ├── Product list (tabs: Semua, Menipis, Habis)
│   │   ├── Product detail → Edit, Movements
│   │   ├── Add Stock (purchase)
│   │   ├── Stock Opname
│   │   └── Waste / Adjustment
│   ├── Keuangan
│   │   ├── Pengeluaran → list / add / detail
│   │   ├── Tutup Buku → history / detail
│   │   └── Laporan → Penjualan | Pengeluaran | Laba | Produk Terlaris
│   └── Lainnya
│       ├── Profil Usaha
│       ├── Langganan (subscription)
│       ├── Sinkronisasi (sync detail)
│       ├── Bantuan & panduan
│       ├── Ekspor data & Privasi
│       └── Phase 3+: Copilot, Simulator, Karyawan, Pemasok, Outlet, Business Passport
└── Global states: offline banner, sync queue badge, update-required gate
```

## 3. Core User Journeys

### J1. First-run onboarding (target: active in under 10 minutes)

```
Install → Open → Tap "Daftar" → Enter phone → OTP → Create PIN
→ Business name → Sector (Kuliner) → Outlet name → Operating hours
→ "Tambahkan produk pertama" (skip allowed)
→ Add 1–3 products (name, price, HPP)
→ Home with empty state: "Mulai dengan catat penjualan pertama"
```

### J2. Record a sale (target: 4 taps or fewer for a repeat item)

```
Kasir → Tap product(s) / change qty → [optional: discount] → Bayar
→ Choose method → Cash: enter received → change shown
→ Simpan → Receipt shown (sale saved on device, queued if offline)
```

### J3. Record an expense via photo (early Phase 3 patch)

```
Beranda → Foto Struk → Camera → OCR (5–10 s)
→ Draft: amount, date, vendor, category guess
→ User confirms or edits → Save → Expense list updated
```

### J4. Daily closing (target: 2 minutes or less)

```
Beranda → Tutup Buku → Screen shows opening cash, cash sales, cash expenses,
expected cash → Enter counted cash → System shows difference
→ If difference ≠ 0: enter note (optional photo)
→ Tutup Hari → Closing summary (share) → Home shows "Sudah tutup buku"
```

### J5. Understand profit and act (Phase 3)

```
Beranda → Insight card: "Laba minggu ini turun 18% dari minggu lalu"
→ Tap "Kenapa?" → Breakdown: sales −8%, material cost +12% (coffee price up)
→ Suggested action: "Cek harga HPP Kopi Susu"
→ Update HPP → Simulator: "Harga Rp 18.000 gives Rp 5.200 profit per glass"
→ Apply new price (confirmed, logged)
```

### J6. Rescue dead stock (Phase 3 → 4)

```
Stok → Alert: "Susu segar: 12 liter, 2 days before expiry, unused for 3 days"
→ Suggested actions: bundle promo / use in menu X / sell at a discount
→ Owner picks one → optionally creates a product discount → tracks the result
```

### J7. Staff shift handover (Phase 4)

```
Cashier opens shift → opening cash → sales during shift
→ Close shift: counted cash, difference → owner notified if difference > tolerance
→ Owner reviews shift summary and audit log (no accusation language)
```

## 4. Screen-by-Screen Specification

Phases: M = MVP, P3 = Phase 3, P4 = Phase 4.

| # | Screen | Purpose | Key elements | Primary action | States and notes | Phase |
|---|---|---|---|---|---|---|
| 1 | Splash / session check | Route the user | Logo, loader | — | Offline: open the app with the cached session | M |
| 2 | Login | Phone auth | Phone field (+62), country hint, Terms link | Kirim OTP | Loading, wrong number, rate limit | M |
| 3 | OTP | Verify the phone | 6-digit boxes, resend timer | Verifikasi | Expired, resend, change number | M |
| 4 | PIN setup / unlock | Fast reopen | Dot PIN, forgot PIN → OTP | Buka | Wrong PIN count, lockout | M |
| 5 | Onboarding wizard | Set up the business | Step progress, 4 short steps, skip on optional | Lanjut | Resume where the user stopped | M |
| 6 | Home (Beranda) | Daily overview | Greeting, today's sales / expenses / estimated profit, compare with yesterday, 4 quick actions, "Perlu perhatian" list, insight cards | Jual (FAB) | Empty state, offline banner, closing reminder | M (insights P3) |
| 7 | Kasir (POS) | Fast sale | Category chips, product grid (name, price), search, cart badge | Bayar | Empty catalog → add product call to action; out-of-stock badge | M |
| 8 | Cart sheet | Review the sale | Line items, quantity stepper, subtotal, discount input, total | Lanjut Bayar | — | M |
| 9 | Payment sheet | Take payment | Method cards (Tunai, QRIS, Transfer, Lainnya), cash keypad, change display | Simpan | No cash keypad for non-cash methods | M |
| 10 | Receipt | Confirm and share | Receipt number, items, total, method, time | Bagikan / Transaksi Baru | Share as image; works offline | M (share S) |
| 11 | Expense list | See spending | Period filter, category filter, total, rows with category chip | + Pengeluaran | Empty state | M |
| 12 | Expense form | Record spending | Amount, category chips, date, note, photo attach, paid-from-till toggle | Simpan | Keep draft if the user leaves | M |
| 13 | Receipt confirm (OCR) | Turn a photo into data | Photo thumbnail, editable amount / date / vendor / category, confidence cue | Simpan | Low confidence → highlight fields; the user always confirms | P3 |
| 14 | Product list | Manage the catalog | Tabs Semua / Menipis / Habis, search, stock badges | + Produk | Large list loads in parts | M |
| 15 | Product form | Add or edit a product | Name, category, price, HPP, unit, track-stock toggle, threshold, archive | Simpan | Price or HPP change writes an audit entry | M |
| 16 | Product detail | One product view | Price, HPP, margin, stock, movements timeline | Tambah Stok / Edit | — | M |
| 17 | Add stock | Purchase without a supplier module | Item, quantity, unit cost, total, date, optional expiry | Simpan | Option: "use this as the new cost" | M |
| 18 | Stock opname | Correct stock | Item list, counted quantity, computed difference, reason | Simpan Hitung | Only changed items submit | M |
| 19 | Waste entry | Record loss | Item, quantity, reason (expired / damaged / other), note | Simpan | Feeds Dead Stock statistics | S |
| 20 | Closing | Reconcile the day | Opening cash, cash sales, cash expenses, expected cash (explained), counted cash, difference block | Tutup Hari | Difference ≠ 0 → note field; offline allowed; locked after close | M |
| 21 | Closing summary | Share proof | Date, totals, difference, note | Bagikan | — | S |
| 22 | Reports hub | See performance | Tabs: Ringkasan, Penjualan, Pengeluaran, Laba, Produk | Period switch | Plain-word explanations behind an info icon | M |
| 23 | Insight card detail | Understand and act | Headline, "Kenapa?" breakdown with numbers, suggested action button, feedback (helpful / not) | Take action | P3; rule-based cards first | P3 |
| 24 | Copilot screen | Ask questions | Suggested questions, short answer with numbers, source period, actions | Ask | On failure, say "not enough data yet" | P3 |
| 25 | Simulator | Test decisions | Inputs: price, cost, discount, volume. Outputs: profit, margin, break-even | Lihat Hasil | Needs 4+ weeks of history; shows the basis | P4 |
| 26 | Dead stock list | Rescue stock | Item, quantity, days idle or days to expiry, value at risk, suggested action | Buat Promo / Pakai | P3 basic, P4 full | P3 |
| 27 | Sync details | Build trust | Last sync time, pending items, retry | Sinkron Sekarang | Explains what is waiting | M |
| 28 | Subscription | Upgrade | Plan compare, IDR price, payment methods | Pilih Paket | M only if billing is ready; otherwise P3 | P3 |
| 29 | Settings / privacy | Control data | Profile, PIN change, export data, consent, delete account | — | Required for trust and law | M (export S) |

## 5. Design System Direction

This becomes a design token set during Build.

**Feel.** Modern fintech and business intelligence. Calm, confident, premium. Not the look of an accounting system.

**Color.**

- Deep ink text on an off-white background.
- One trust color for primary actions (for example deep teal or indigo).
- Semantic colors: green for profit, red for loss or danger, amber for warning.
- Never show profit or loss by color alone. Always add a sign or a label.

**Typography.**

- One clean sans-serif with full Latin support.
- Body text 16 sp or larger.
- Tabular numbers for money columns.
- Test readability at 200% system font scale.

**Layout and touch.**

- 8-pt spacing grid.
- Touch targets 48 dp or larger.
- One primary button per screen: full width, near the thumb.
- Bottom sheets for pickers and short actions.

**Money format.** Always `Rp 25.000`. Large totals may use `Rp 25 rb` in chips, with the full value on tap or in reports.

**Important components.**

- Summary card.
- Insight card: headline, numbers, confidence, feedback buttons.
- Quick action tile.
- Amount keypad.
- Category chip: icon + word.
- Product tile.
- Stock badge.
- Offline and sync banner.
- Confirm sheet for risky actions.
- Empty state with one action.
- Bottom sheet picker.
- Period switcher.
- Chart: single-series bar or line only.
- Toast with undo where safe.

**Low-end device rules.**

- No heavy shadows or blur.
- Few fonts.
- Virtualized lists.
- Compressed images.
- Start under 2 seconds on a 2019-class Android phone.
- App size target under 40 MB.
