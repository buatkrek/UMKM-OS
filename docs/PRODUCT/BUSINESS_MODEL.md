# BUSINESS MODEL

**Status:** Phase A. Prices are hypotheses [A] to test with `docs/phase-1/05-pricing-test-plan.md`.

## Plans (proposed)

| Plan | Price | For | Main content |
|---|---|---|---|
| Gratis | Rp 0 | One outlet, trying the app | Sales, expenses, products, stock, daily closing, basic profit report |
| Pro | Rp 79.000 / month or Rp 599.000 / year | One outlet, owner who wants control | Insights, Copilot, Simulator, Dead Stock Rescue, Guardian, CSV export, staff accounts |
| Bisnis | Rp 249.000 / month | Up to 3 outlets | Pro + multi-outlet, roles, later supplier tools |

Billing is **not implemented** in v0.1. All features are open in the current build.

## Cost drivers (to verify with quotes)

- Hosting one app server near Indonesia.
- Managed database (PostgreSQL when the cloud sync is added) — v0.1 uses SQLite.
- OTP/SMS provider cost per login (only if OTP is added).
- OCR and LLM usage per business (only when connected).
- Payment gateway fees for billing.

## Revenue logic

- Free plan builds habit and data.
- Pro sells certainty: accurate HPP and profit, early warnings on waste and cash gaps, what-if simulations.
- Annual plan improves cash flow and lowers churn.
- No ads. No selling of user data. No lending without a licensed partner.

## Price anchors (December 2026 research, recheck before use)

Majoo Starter Rp 249.000/outlet/month; Moka Basic Rp 299.000/outlet/month; Kasir Pintar Pro about Rp 666.000/year; Qasir Pro about Rp 699.000/year. RP 79.000/month sits under the monthly POS prices while including the intelligence layer.

## What the model does not do yet

- No subscription table or billing provider in the database.
- No plan limits enforced in code.
- Pricing signal not yet collected.
