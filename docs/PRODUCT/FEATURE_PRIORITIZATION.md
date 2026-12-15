# FEATURE PRIORITIZATION

**Status:** Phase A. Uses MoSCoW. "Delivered" means built in v0.1 and covered by tests.

## Must have (MVP core)

| Feature | Priority | Status in v0.1 |
|---|---|---|
| Register/login with phone + PIN | Must | IMPLEMENTED + TESTED |
| Business onboarding + settings (TZ, day-start hour, cash tolerance) | Must | IMPLEMENTED + TESTED |
| Products, categories, archive | Must | IMPLEMENTED + TESTED |
| Ingredients with unit conversion and cost per unit | Must | IMPLEMENTED + TESTED |
| Recipes with yield and waste, HPP formula | Must | IMPLEMENTED + TESTED |
| Fast sale entry, discount, cash/QRIS/transfer/other/unpaid, change | Must | IMPLEMENTED + TESTED |
| HPP snapshot per sale line | Must | IMPLEMENTED + TESTED |
| Expenses with category and paid-from (till/other) | Must | IMPLEMENTED + TESTED |
| Stock ledger, purchases, opname, waste, low-stock alert | Must | IMPLEMENTED + TESTED |
| Automatic ingredient deduction on sale, reversal on void | Must | IMPLEMENTED + TESTED |
| Daily closing with expected cash and difference | Must | IMPLEMENTED + TESTED |
| Plain-language profit report, top products, CSV export | Must | IMPLEMENTED + TESTED |
| Roles (owner, cashier), audit log | Must | IMPLEMENTED + TESTED |

## Should have

| Feature | Status |
|---|---|
| Rule-based insights and Copilot Q&A (no LLM) | IMPLEMENTED + TESTED (rules only) |
| Business Simulator (price, volume, ingredient cost, discount, break-even) | IMPLEMENTED + TESTED |
| Dead Stock Rescue (slow items, expiring lots, suggestions) | IMPLEMENTED + TESTED (list + text suggestions; no outcome tracking) |
| Smart Business Guardian (cash difference, unusual expense) | IMPLEMENTED + TESTED (2 rules) |
| Expiry dates on stock lots | IMPLEMENTED + TESTED |
| Staff invite by owner | IMPLEMENTED + TESTED |
| Offline-first sync | NOT STARTED |
| Receipt OCR, voice input | NOT STARTED (needs provider) |
| PDF export | NOT STARTED |
| LLM worded insights | NOT STARTED (needs provider and consent) |

## Could have

- Payment gateway (QRIS live) via licensed partner.
- Employee module, supplier catalog and purchase orders.
- Multi-outlet UI.
- Subscription billing (plans exist on paper only).

## Future consideration (after trust and user base)

- Collective Purchasing.
- Business Passport.
- Surplus Stock Exchange (definition unsettled; low priority).

## Dependency order

1. Clean ledger data (sales, expenses, stock, closing).
2. Analytics from that ledger (reports, insights, simulator).
3. Zero-input capture (OCR, voice) to lower entry friction.
4. Ecosystem features that need many active businesses.

Never build layer 4 before layer 1 is reliable.
