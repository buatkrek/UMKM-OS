# PROJECT DECISION LOG

Newest first. Format: date, decision, alternatives, reason, who/what it affects.

## 2026-12-15 — Session 4 (architecture split, analytics, settings)

| # | Decision | Alternatives | Reason |
|---|---|---|---|
| D-033 | Keep the 15 requested documents with exact file names; move replaced v0.1 guides (`API_GUIDE.md`, `CODEBASE_GUIDE.md`, `DEPLOYMENT.md`) to `docs/archive/` instead of deleting | Delete old guides, keep duplicate names | User asked for exact documentation names; archive keeps history and follows the file safety policy |
| D-032 | Commit on `development/umkm-os-build` and push to GitHub as requested; PR creation attempted, blocked by missing `gh` CLI/token, compare link reported instead of merging | Merge to default branch, skip push | User asked to push to the development branch, never merge to default without approval; pushing to a feature branch does not touch the default branch |
| D-031 | Split the monolith into top-level `backend/` and `frontend/`; backend serves `frontend/` statically by default (`SERVE_FRONTEND=0` to disable); old client archived at `docs/archive/frontend-app-v0.1.js` | Keep `apps/backend/public`, create a second server | Clear separation as requested; single origin keeps CSP `'self'` and avoids CORS; archive avoids deleting working code |
| D-030 | Backend layering: `config/`, `middleware/`, `repositories/`, `services/`, `controllers/`; keep existing `modules/` and make `modules/reports.js` route-only | Rewrite everything into controllers | Lower risk: working domain routes stay; new analytics/settings get clean layers without duplication |
| D-029 | Analytics formulas: revenue = SUM(total) of completed sales (after discount, unpaid included and shown separately); COGS = SUM(ROUND(hpp_snapshot × qty)); opex = recorded expenses; net = gross − opex; margin = net/revenue; voided sales/expenses excluded everywhere | Cash-basis revenue, current HPP cost, include unpaid only when paid | Matches how the business records sales (accrual event at sale time), keeps history accurate when ingredient costs change, and shows customer debt explicitly. Top-product revenue uses pre-discount `line_total`; documented in FINANCIAL_ANALYTICS.md |
| D-028 | Period fairness: complete period compares with complete previous calendar period; incomplete current period compares with the same elapsed days of the comparison period; `year_ago` shifts years with date clamping and uses −364 days for weeks; custom previous = same-length window before | Always compare with full previous period | Avoids misleading drops (e.g. 1–16 Dec vs full November); documented and tested in `periods.js` / `analytics.test.js` |
| D-027 | Periods: day, week (Mon–Sun ISO week), month, quarter, year, custom (max 366 days); anchor date defaults to business today and is clamped to today | Rolling 30 days only | User asked for daily-to-yearly reporting; rolling 30 days remains in Laporan → Ringkasan |
| D-026 | User settings in a dedicated `user_settings` table (theme, language, date_format, number_format, default_period); business info + currency via existing `PATCH /v1/business` (owner); migration v2 additive with CHECK constraints | Add columns to `users` for preferences; store preferences in localStorage only | Per-user preferences separated from account and business rows; server is source of truth across devices; migrations stay additive |
| D-025 | Defaults: theme `system`, language `id`, date format `DD MMM YYYY`, number format `id-ID`, default period `month`. Currency is `IDR` only; changing currency never converts stored amounts | Allow multiple currencies | No exchange-rate source or accounting requirement for conversion; safer to reject other currencies than to show wrong money values |
| D-024 | Avatars are six color presets (initials + preset color); no photo upload. Email is optional profile data without verification yet | Image upload to disk, skip email | Photo upload needs storage, size limits, moderation, and CSP `img-src` changes; email is useful contact/profile data now and can be verified when a provider exists |
| D-023 | Theme applied through CSS tokens keyed on `<html data-theme="light|dark">`; `data-theme-mode` keeps `system`; `matchMedia` listener updates live; `theme-color` meta follows the theme | Separate dark stylesheet per page, class toggles per component | One token set covers all components; no per-component dark overrides; instant switching without reload |
| D-022 | Preferences cached in `localStorage` (`umkm_prefs_v1`) for first paint and the sign-in screen; server values from `/v1/auth/me` are the source of truth after sign-in | No cache (flash of wrong theme), cookie | Instant correct theme/language on load and on the login screen; cache holds no secrets |
| D-021 | Insight cards carry stable `code`, `params`, `action_code`, `data_refs`; frontend localizes via dictionaries; Copilot accepts `lang`; API error messages remain Indonesian (documented limitation) | Translate sentences on the backend per language, rewrite all error messages to codes now | Backend stays language-neutral for new insight text with minimal API churn; error-message localization needs an error catalog and is listed as a remaining task |
| D-020 | Frontend converted from the monolithic `app.js` to zero-dependency ES modules (`pages/`, `components/`, `services/`, `i18n/`); optional `frontend/serve.js` dev server with `/v1` proxy; `node:test` i18n tests | Add a framework/bundler; keep one big file | No build step and no dependencies as required; modules make the new pages/settings tractable; i18n tests catch missing keys and untranslated insight codes |

## 2026-12-15 — Session 3 (UI/UX redesign)

| # | Decision | Alternatives | Reason |
|---|---|---|---|
| D-019 | Keep the same render functions, IDs, and API calls; redesign markup, CSS, and helpers only | New framework (React/Vue) | Preserves all working flows; zero dependencies; works on low-end Android |
| D-018 | Inline SVG icons in a small `ICONS` map; system fonts only | Icon font, emoji, icon package | No network requests, no new dependency, crisp at any size, CSP-safe |
| D-017 | Charts drawn with CSS bars from existing `by_day`, `top_products`, `expenses_by_category` data | Chart library, canvas | No dependency, tiny DOM cost, readable on 360 px screens |
| D-016b | Payment method uses pill radio choices instead of a `<select>`; discount updates total live | Keep select | Fewer taps at the counter; same `payment_method` values sent to the API |

## 2026-12-15 — Session 2 (build)

| # | Decision | Alternatives | Reason |
|---|---|---|---|
| D-016 | Development branch `development/umkm-os-build`, local commits only, no push | Commit to main | User asked to protect the default branch; push was not requested |
| D-015 | Build core app as Node.js 24 + `node:sqlite` + `node:http`, zero dependencies | TypeScript/NestJS + PostgreSQL | No TypeScript, PostgreSQL, or Docker on the machine; zero-dep Node runs and tests immediately; SQLite migrations stay portable |
| D-014 | Deliver a mobile-first web client now; Flutter Android app deferred | Write Flutter code untested | Flutter/Dart/Java/Android SDK are absent; shipping unverifiable Dart would risk a non-building app. Web client was verified in a real browser |
| D-013 | Phone + PIN login, scrypt, opaque revocable tokens | SMS OTP first, JWT | No SMS provider; no secret signing key; revocation works |
| D-012 | Rule-based Copilot and insights (no LLM) | Wait for LLM provider | Database computes, rules answer, zero cost, no data leaves the server; LLM can word answers later |
| D-011 | Ingredient cost = last purchase unit cost | Weighted average | Simple to explain; average cost is a later upgrade |
| D-010 | Stock is derived from an append-only movement ledger; one movement per product per sale | Running balance column | No drift; partial unique index stops double deduction |
| D-009 | Fixed costs in the Simulator = recorded expenses for the period | Ask user for fixed costs | One less input; stated in assumptions |
| D-008 | Voids allowed only on the same day and only while the day is open | Allow owner void on any day | Keeps closed-day lock simple and auditable |
| D-007 | Closing requires a note for any non-zero difference; alert only above tolerance | Block closing above tolerance | Owners must be able to close; Guardian flags large gaps |

## 2026-12-15 — Session 1 (docs)

| # | Decision | Reason |
|---|---|---|
| D-006 | Save blueprint as 12 topic files under `docs/` | User request; index in `docs/README.md` |
| D-005 | Add Phase 1 research kit under `docs/phase-1/` | Follows blueprint; no app code |
| D-004 | "UMKM Stock Exchange" flagged as undefined | Brief gives no definition; low priority |
| D-003 | Prices Gratis / Pro Rp 79.000 / Bisnis Rp 249.000 as testable hypotheses | Grounded in December 2026 competitor check; needs Phase 1 test |

## 2026-12-15 — Session 0

| # | Decision | Reason |
|---|---|---|
| D-002 | Keep MIT `LICENSE` untouched | Existing license, Copyright 2026 buatkrek |
| D-001 | Blueprint only, no code, until user asks | Original user instruction |
