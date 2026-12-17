# IMPLEMENTATION STATUS — v0.2.1

**Last updated:** 2026-12-17 (session 5). **Branch:** `development/umkm-os-build`.
Statuses: NOT STARTED, IN PROGRESS, IMPLEMENTED, TESTED, BLOCKED, DEFERRED.
`TESTED` = the relevant automated tests passed (**backend 36/36, frontend 4/4 on 2026-12-17**) and, where marked **B**, the flow was checked in a real browser (Playwright) on the running app.

This file tracks status per feature. For the detailed per-button audit (classes 1–5, root causes, remaining work) see [FEATURE_AUDIT.md](FEATURE_AUDIT.md). The session-4 status page is kept at [../IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md).

## Session 5 changes

| Feature | Status | Source | Evidence |
|---|---|---|---|
| Profile save / business save / change PIN in browser | TESTED (fixed) | `frontend/src/pages/settings.js` | Was broken (`$ is not defined`); A + B |
| Wrong old PIN keeps the session | TESTED (fixed) | `frontend/src/services/api.js` | A + B |
| Top bar refresh after profile/preferences change | TESTED (fixed) | `shell.js`, `main.js` | B |
| Default report period applies immediately | TESTED (fixed) | `settings.js` | B |
| Logout clears account data (cart, lists) | TESTED (fixed) | `state.js`, `main.js` | B |
| Waste recording UI | TESTED (new) | `pages/produk.js` + existing `POST /v1/inventory/waste` | A (`operations.test.js`) + B |
| Recent expenses + void in Catat | TESTED (new) | `pages/catat.js` + existing expense APIs | A + B |
| Product / ingredient search | TESTED (new) | `pages/produk.js`, styles | B |
| Opname, waste, expense void, staff existing user | TESTED (new tests) | `backend/tests/operations.test.js` | A (3 tests) |
| Design system refresh (tokens, desktop rail, task grids) | TESTED | `frontend/styles.css`, page wrappers | B at 320–1440 px, light/dark, ID/EN |
| Original logo, app icons, manifest icons, favicon | TESTED | `frontend/assets/*`, `scripts/make-icons.py` | B (files served), manifest valid |
| Documentation set under `docs/DEVELOPMENT`, `docs/TECHNICAL`, `docs/FEATURES`, `docs/SECURITY` | IMPLEMENTED | this folder + siblings | — |

## Overall status (all versions)

| Area | Status | Notes |
|---|---|---|
| Auth (register, login, logout, change PIN, sessions) | TESTED | Phone + PIN only; no OTP/reset |
| Business onboarding + business preferences | TESTED | API tested; onboarding form not re-submitted in browser this session |
| Roles (owner/cashier) and business isolation | TESTED | Cashier blocked from reports, analytics, insights, members, voids, product edits, opname, waste |
| Products, ingredients, recipes, HPP | TESTED | HPP snapshot at sale time |
| Sales, void, stock deduction | TESTED | Cash/QRIS/transfer/other/unpaid |
| Expenses + void + recent list | TESTED | No edit (void and re-record only) |
| Inventory: purchases, expiry lots, opname, waste | TESTED | Movement history API tested; no UI screen |
| Daily closing, day lock, history | TESTED | |
| Dashboard, reports summary, CSV export, insights | TESTED | CSV only (no Excel/PDF) |
| Financial analytics (periods, comparisons, metrics, charts, insights) | TESTED | DB cross-check matches |
| Business Simulator, Dead Stock Rescue | TESTED (simulator), IMPLEMENTED (dead stock list) | Rule-based, real calculations |
| Copilot (rule-based Q&A) | TESTED | No LLM |
| Profile and settings (5 sections) | TESTED | Theme/language/profile/business/security verified in browser |
| i18n id/en | TESTED | UI text; API error text Indonesian only |
| UI/UX, responsive, dark mode | TESTED | Screenshots under `docs/screenshots/audit/` |
| PWA install icons | IMPLEMENTED | No service worker/offline |

## Not implemented / blocked (unchanged or newly listed)

| Feature | Status | Why |
|---|---|---|
| PR creation from this environment | BLOCKED | No `gh` CLI and no GitHub token; push to the development branch works |
| Excel import/export, PDF, Data Center import validation | NOT STARTED | Not built in v0.2; requires format/export decisions |
| Customers, suppliers, receivables settlement, payables, invoices/quotations | NOT STARTED | Not in the current data model |
| Category management UI, unarchive product, remove staff, movement history UI, insight feedback buttons | NOT STARTED | APIs exist for categories/movements/feedback; UI work remains |
| API error-message localization | NOT STARTED | Needs an error-code catalog |
| LLM Copilot, OCR, voice, OTP/email verification, billing, multi-outlet UI, offline sync, Flutter app | NOT STARTED | Providers/architecture not chosen; Flutter SDK absent |
| HTTPS production deployment, CI, monitoring, automated backup scheduling | NOT STARTED | Deployment phase |

## Next steps

1. Capture the PR on GitHub from `development/umkm-os-build` to the default branch (approval required before merge).
2. Add UI for existing APIs: inventory movements, category manager, insight feedback, onboarding browser test.
3. Decide and build the next data features (unpaid settlement, customers) or the Data Center (import/validate) based on product priority.
4. Localize API errors through error codes.
