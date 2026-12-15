# ROADMAP

**Status:** Updated 2026-12-15 to match the build. Blueprint phases in [../10-roadmap-and-milestones.md](../10-roadmap-and-milestones.md).

## Phase 0 — Blueprint (done)

23-deliverable product blueprint, 12 files under `docs/`.

## Phase 1 — Validation (kit ready, not run)

30 interviews, diary study, teardown, prototype test, pricing test. Kit in `docs/phase-1/`. Exit gate: 60% top-3 pain; 8 of 15 would use weekly.

## Phase 2 — Foundation build (delivered as v0.1 in this repo)

What is actually built and tested:

- Backend modular monolith: Node.js 24, built-in SQLite, REST `/v1`.
- Auth (phone + PIN, hashed with scrypt, opaque session tokens), roles (owner, cashier), business isolation.
- Business onboarding, settings, timezone, day-start hour, cash tolerance.
- Products, categories, archive; ingredients; recipes; HPP with yield and waste.
- Sales (cash, QRIS record, transfer, other, unpaid), discounts, change, idempotent client IDs, void with stock reversal, HPP snapshots.
- Expenses (category, paid-from till/other).
- Inventory ledger: purchases with unit conversion and expiry, opname, waste, low stock, automatic recipe deduction.
- Daily closing: expected cash, difference, note rule, day lock, history.
- Reports: 7/30-day summary, daily breakdown, top products, expense by category, cash flow, CSV export.
- Rule-based insights, Copilot Q&A, Simulator, Dead Stock list, Guardian (cash difference, unusual expense), feedback log.
- Mobile-first web client in Indonesian; installable shell (manifest).
- 22 automated tests (unit + integration).

Not yet delivered from the blueprint: Flutter Android app, offline-first sync, SMS OTP, receipt OCR, voice capture, LLM wording, PDF export, billing/subscriptions, multi-outlet UI, supplier module, Collective Purchasing, Business Passport, Surplus Stock Exchange.

## Phase 3 — Zero-input and real AI (next)

1. Receipt photo -> OCR -> draft expense -> confirm. Provider interface first.
2. Voice -> structured draft -> confirm. Indonesian speech provider.
3. LLM wording for insights and Copilot, behind an interface, with number guardrails and consent.
4. Offline-first mobile client with outbox and `/sync` endpoints.
5. QRIS live integration via licensed partner (business decision needed).

## Phase 4 — Team and scale

Employees, suppliers, purchase orders, multi-outlet UI, billing (Gratis / Pro Rp 79.000 / Bisnis Rp 249.000).

## Phase 5 — Ecosystem

Collective Purchasing, Business Passport, Surplus Stock Exchange (only after trust and user base).
