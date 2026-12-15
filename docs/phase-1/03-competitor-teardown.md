# 03 — Competitor Teardown Checklist

**Goal.** Test competing Indonesian POS and bookkeeping apps hands-on. Find where each one fails for a culinary micro-business. Do not rely on marketing pages for the experience.

**Blueprint reference:** [01-product-overview.md](../01-product-overview.md), [03-uvp-and-feature-prioritization.md](../03-uvp-and-feature-prioritization.md).

## 1. Apps to Test

Use trial or free plans. Do not buy full plans unless needed.

| # | App | Source | Priority |
|---|---|---|---|
| 1 | Majoo | Vendor page and free trial | High |
| 2 | Moka POS | Vendor page and free trial | High |
| 3 | Kasir Pintar | Free plan | High |
| 4 | Qasir | Vendor page | High |
| 5 | iREAP POS | Free Lite plan | Medium |
| 6 | Pawoon | Free or trial plan | Medium |
| 7 | A general bookkeeping app (for example BukuWarung-type or Kledo) | Free plan | Medium |
| 8 | A spreadsheet or paper notebook routine | Owner interview | Reference |

**Market prices to recheck on the day of the teardown** (prices change; these were seen in December 2026): Majoo Starter Rp 249.000, Moka Basic Rp 299.000, Kasir Pintar Pro about Rp 666.000 per year, Qasir Pro about Rp 699.000 per year, iREAP POS Pro about Rp 500.000 per year.

## 2. Test Setup (Same for Every App)

- Device: one cheap Android phone (2019 class or similar) plus one mid-range phone. Record model and OS.
- Network: one run on Wi-Fi, one run with airplane mode, one run with slow mobile data.
- Profile: create a test culinary business:
  - Name: "Warung Uji Kopi"
  - 30 products (10 with stock tracking, 5 with recipes if the app supports it)
  - 20 sales, 5 expenses
- Timebox: 2–3 hours per app. Do not get stuck.

## 3. Task List

Do each task. Record time, taps, failures, and feelings.

| # | Task | Success = |
|---|---|---|
| T1 | Sign up and create a business | Done in 5 minutes or less |
| T2 | Add 3 products with price and cost | Done; check if cost (HPP) is easy to find |
| T3 | Record a sale with a product and cash change | Done in 4 taps or less after choosing products |
| T4 | Record a discount | Done |
| T5 | Record an expense with a photo | Done; check if OCR exists |
| T6 | Do stock in and stock opname | Done; check if difference is explained |
| T7 | Record a recipe-based HPP | Done or clear that it is missing |
| T8 | Close the day: cash count and difference | Done; check if expected cash is shown |
| T9 | Find today's profit | Done in 2 screens or less |
| T10 | Find top products for the week | Done |
| T11 | Record a sale in airplane mode | Done; note what breaks |
| T12 | Create a staff login with limited access | Done; check role options |
| T13 | Find the price and upgrade path | Found in 2 minutes or less |
| T14 | Export data | Done or clear that it is missing |
| T15 | Look for an insight or recommendation | Found? Is it real analysis or a static report? |

## 4. Checklist Per App

Save as `evidence/teardown-<app>.md`.

```
# Teardown: <App name>

- Date:
- Device(s): model, OS, rough age
- App version:
- Plan used: free / trial
- Price seen on vendor page (date checked):
- Free plan limits, if any:

## Task results

| Task | Result (pass / partial / fail) | Time | Taps | Notes |
|---|---|---|---|---|
| T1 Sign up | | | | |
| T2 Add products | | | | |
| T3 Record sale | | | | |
| T4 Discount | | | | |
| T5 Expense + photo | | | | |
| T6 Stock | | | | |
| T7 Recipe HPP | | | | |
| T8 Closing | | | | |
| T9 Today's profit | | | | |
| T10 Top products | | | | |
| T11 Offline sale | | | | |
| T12 Staff roles | | | | |
| T13 Pricing page | | | | |
| T14 Export data | | | | |
| T15 Insight | | | | |

## Category checklist (yes / no / partly)

- [ ] Indonesian language by default
- [ ] IDR formatting correct (Rp 25.000)
- [ ] Onboarding in 5 steps or fewer
- [ ] Product cost (HPP) field easy to find
- [ ] Sale in 4 taps or fewer
- [ ] Cash change calculator
- [ ] QRIS support (manual label or live)
- [ ] Stock ledger and opname
- [ ] Low-stock alert
- [ ] Expiry date or lot tracking
- [ ] Day close with expected cash and difference
- [ ] Profit report in plain words
- [ ] Insight or recommendation card
- [ ] Offline mode works
- [ ] Sync when online again
- [ ] Staff roles and permission limits
- [ ] Audit log
- [ ] Receipt share to WhatsApp
- [ ] Data export
- [ ] Performance on low-end device (subjective 1–5)
- [ ] App size (MB)

## Strengths
1.

## Weaknesses for culinary micro-businesses
1.

## Evidence
- Screenshots:
- Quotes from reviews (Play Store) with date:

## Relevance to UMKM OS
- What we must match (table stakes):
- Where we can do better (differentiation):
- What we should not copy:
```

## 5. Quick Comparison Table for Markdown Notes

After 4+ teardowns, fill this in `findings.md`:

| App | Entry price / month | Free plan | Sale in ≤ 4 taps? | HPP easy? | Offline? | Closing + difference? | Insight? | Low-end perf (1–5) | Biggest weakness |
|---|---|---|---|---|---|---|---|---|---|
| Majoo | | | | | | | | | |
| Moka | | | | | | | | | |
| Kasir Pintar | | | | | | | | | |
| Qasir | | | | | | | | | |
| iREAP | | | | | | | | | |
| Pawoon | | | | | | | | | |
| Bookkeeping app | | | | | | | | | |

## 6. Rules

- Record what you see. Do not fill a cell from memory or from a marketing page.
- Mark the date for every price check.
- Take screenshots for key steps (onboarding, HPP field, closing, insight).
- Note Play Store review themes (repeat complaints) with dates. Reviews are evidence, not proof.
