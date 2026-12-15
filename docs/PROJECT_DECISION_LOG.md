# PROJECT DECISION LOG

Newest first. Format: date, decision, alternatives, reason, who/what it affects.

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
| D-012 | Rule-based Copilot and insights (no LLM) | Wait for LLM provider | Database computes, rules answer in Indonesian, zero cost, no data leaves the server; LLM can word answers later |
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
