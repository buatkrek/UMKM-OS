# 04 — Detailed Functional Requirements

Priority: **M** = must, **S** = should, **C** = could.
All details below are draft requirements for design. Treat them as [A] until a design review confirms them.

## Authentication (AUTH)

- **AUTH-01 (M):** Login with phone number and SMS or WhatsApp OTP. OTP has cost in Indonesia. Add rate limits and a provider fallback.
- **AUTH-02 (M):** 4–6 digit PIN for app reopen. Auto-lock after a set inactive time.
- **AUTH-03 (S):** Invite staff by phone. Roles: Owner, Cashier. A cashier cannot view profit, reports, or settings.
- **AUTH-04 (M):** One active device per session. Logout can revoke sessions.

## Business profile (BIZ)

- **BIZ-01 (M):** Onboarding wizard: business name → sector (culinary) → outlet name → operating hours. Optional fields can be skipped and saved later.
- **BIZ-02 (M):** Currency IDR. Timezone WIB, WITA, or WIT per outlet. Indonesian date format.
- **BIZ-03 (S):** Logo, address, phone for receipts.
- **BIZ-04 (M):** "Business day start hour" setting for businesses open past midnight. Important for coffee shops and night stalls.

## Products (PRD)

- **PRD-01 (M):** Create or edit product: name, category, price, HPP, unit (porsi, gelas, pcs), track-stock flag, low-stock threshold.
- **PRD-02 (M):** Archive product. History stays.
- **PRD-03 (M):** Quick-add common items during onboarding. Use a suggestion list. Do not pre-fill charged items.
- **PRD-04 (C):** Category management.
- **PRD-05 (S):** Photo per product. Compressed and optional.

## Sales (SAL)

- **SAL-01 (M):** Build a cart: tap products with large touch targets, adjust quantity, remove item.
- **SAL-02 (M):** Discount: amount or percent per transaction. Per-item discount in a later patch.
- **SAL-03 (M):** Payment method types: Cash (with change calculator), QRIS (recorded as paid), Transfer, Other. No live payment capture in the MVP.
- **SAL-04 (M):** Save a sale offline. The receipt number comes from the device. Sync keeps the number unique.
- **SAL-05 (M):** Void a sale only on the same business day, with a reason. A void creates a reversal record. Never delete.
- **SAL-06 (S):** Share a receipt image through WhatsApp.
- **SAL-07 (M):** Apply a stock movement for each sold item with track-stock on. For recipe products, deduct ingredient stock.
- **SAL-08 (M):** Snapshot price and HPP in the sale line at the moment of sale. Later price changes must not change old profit.

## Expenses (EXP)

- **EXP-01 (M):** Create an expense: amount, category (ingredients, wages, utilities, rent, other), date, note, photo.
- **EXP-02 (M):** Mark the source as "paid from till" or "paid from other source", so cash closing stays correct.
- **EXP-03 (S):** Receipt photo → OCR draft (amount, date, vendor) → user confirms or edits before save.
- **EXP-04 (M):** Void or correct on the same day, with an audit entry.
- **EXP-05 (C):** Expense list filtered by period and category.

## Inventory (INV)

- **INV-01 (M):** Stock ledger. Every change is a movement with quantity, time, user, and reference: sale, purchase-in, adjustment, waste, transfer.
- **INV-02 (M):** Add stock (purchase) without a full supplier module: item, quantity, total cost, date.
- **INV-03 (M):** Stock opname. The user enters the counted quantity. The system computes the difference and records a movement with a reason.
- **INV-04 (M):** Low-stock alert using the threshold or minimum stock.
- **INV-05 (S):** Waste entry with a reason: expired, damaged, staff meal.
- **INV-06 (S):** Optional expiry date on stock-in (lots). Needed later for Dead Stock Rescue. Collect this data from day 1.

## Cost of goods sold, HPP (HPP)

- **HPP-01 (M):** Fixed HPP per product.
- **HPP-02 (S):** Recipe: a product has a list of ingredients with quantities. The system computes HPP from the latest ingredient cost. When an ingredient cost changes, recalculate and show a notice.
- **HPP-03 (M):** Show profit per product = price − HPP. Say in plain words that shared costs are not included.

## Reports (RPT)

- **RPT-01 (M):** Home summary: today's sales, expenses, estimated profit, transaction count. Compare with yesterday.
- **RPT-02 (M):** Period report for 7 days and 30 days: sales, expenses by category, estimated profit, top 5 products by sales and by profit.
- **RPT-03 (M):** Use the words "estimasi laba" (estimated profit). Explain what is included: sales − HPP of items sold − recorded expenses.
- **RPT-04 (C):** Simple charts. Two per screen at most. Readable on small screens.

## Daily closing (CLO)

- **CLO-01 (M):** Opening cash. Fill it from the last closing.
- **CLO-02 (M):** Expected cash = opening + cash sales − cash expenses − cash refunds and voids.
- **CLO-03 (M):** Owner or cashier enters counted cash. The system shows the difference and asks for a note if it is not zero.
- **CLO-04 (M):** Close creates a permanent closing record. Records for a closed day are locked. A void needs the owner role, a reason, and an audit entry.
- **CLO-05 (S):** Closing summary can be shared as an image.

## Sync and audit (SYN, AUD)

- **SYN-01 (M):** All writes work offline and queue for sync.
- **SYN-02 (M):** Idempotent upload. Sending the same record twice does not create a duplicate.
- **SYN-03 (M):** Clear status text: "Tersimpan di perangkat. Menunggu sinkronisasi."
- **AUD-01 (M):** Every important action writes an audit log: login, void, price change, HPP change, closing, role change, data export.

## Guardian rules (GRD)

- **GRD-01 (M, at closing):** Show the cash difference when it is larger than the tolerance set by the owner. Default tolerance: Rp 10.000.
- **GRD-02 (Phase 3):** Repeated differences across days.
- **GRD-03 (Phase 3):** High void rate by shift. An expense size that is unusual against past records.
- **GRD-04 (Phase 3):** A trend of stock count mismatches.
- **GRD-05 (all):** Alerts use neutral language and never name a person as a suspect.

## Business rules that apply everywhere

- Money is stored in integer rupiah.
- A closed day is locked for edits.
- Void and correction create new records. Nothing is silently deleted.
- All records belong to one business, and access checks use the business from the user's session.
