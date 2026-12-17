# DEVELOPMENT LOG

Newest first. One entry per meaningful implementation phase: what changed, files, API/DB impact, tests, results, limitations.

## 2026-12-17 — Session 5: full audit, settings fixes, UI refresh, docs

**Branch:** `development/umkm-os-build` · **Commit:** session 5 commit (see `git log -1`, message "Audit app, fix settings and add UI refresh"). **Base commit:** `3998b31`.

### Phase 5.1 — Baseline and audit

- Ran existing suites: backend 33/33 pass, frontend 4/4 pass.
- Captured "before" screenshots in `docs/screenshots/audit/before/` at 390 px and 1440 px.
- Walked all pages, buttons, forms, menus, and settings in a real browser against the running app (`backend` serving `frontend/` on port 3000).

### Phase 5.2 — Settings repairs (bugs found in the audit)

| Bug | Previous behavior | New behavior | Files |
|---|---|---|---|
| Profile save, business save, change PIN | Toast `$ is not defined`; nothing saved | Save works; top bar updates; values persist across reload | `frontend/src/pages/settings.js` |
| Wrong old PIN | Signed the user out (401 treated as session expiry) | Inline "PIN lama salah.", session kept | `frontend/src/services/api.js` |
| Top bar after format/language/profile change | Stale until navigation | Repainted immediately | `frontend/src/main.js`, `frontend/src/shell.js` (new `refreshChrome()`) |
| Default report period | Only applied after reload | Applied to Analytics in the same session | `frontend/src/pages/settings.js` |
| Logout / session expiry | Cart and loaded lists survived | `resetSessionState()` clears account data | `frontend/src/state.js`, `frontend/src/main.js` |
| Currency in business settings | Fake one-option dropdown | Disabled read-only `IDR` field | `frontend/src/pages/settings.js` |
| Avatar initials | Only changed after save | Live preview while typing the name | `frontend/src/pages/settings.js` |

Verified in the browser: profile name/avatar save → reload → revert; dark/system/light + reload + logout/login; EN/ID + reload; date/number format sample + top bar; business phone/address/default period save and revert; revoke other sessions (2 → 1); wrong old PIN keeps session; PIN change 1234 → 1235 → 1234 with login checks.

### Phase 5.3 — Missing frontend for existing APIs

- **Waste recording:** new inline form on each ingredient card (Produk → Bahan → "Buang / waste") using `POST /v1/inventory/waste`. Browser check: "Cup plastik" 199 → 198.99 pcs, movement type `waste`, reason recorded.
- **Expense list + void:** Catat → Pengeluaran now lists the last 6 expenses; today's recorded expenses have "Batalkan" (reason prompt) using `POST /v1/expenses/:id/void`. Browser + API check: recorded → voided; report excludes it.
- **Product/ingredient search:** filters the loaded list as you type (`n of total`), empty state with clear button. Browser check: "mie" → 1 of 10.
- **Home insights:** removed the `profit_today` card that duplicated the hero.
- **Copy:** grammar-safe English insight titles and item counts.
- **Icons/strings:** new keys in both dictionaries (id/en parity test passes).

### Phase 5.4 — UI/UX refresh and original assets

- New palette tokens (warm paper + deep forest; dark warm-green), 16 px cards, subtle elevation, solid deep-green hero with a faint watermark of the brand glyph instead of a gradient.
- Desktop (≥1000 px): bottom navigation becomes a 208 px left rail; Beranda, Analitik/Ringkasan, Usaha use two-column task grids; Produk uses a two-column card grid; skips link; charts/tables unchanged in data.
- Top bar: "UMKM OS" kicker, new brand mark, business name, role + date; profile menu width fixed for 320 px.
- Touch targets: chips 40 px, choice pills 42 px.
- **Original assets created:** `frontend/assets/logo-mark.svg`, `app-icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `empty-ledger.svg`, `README.md`; generator `scripts/make-icons.py` (pure Python, no third-party libraries). Manifest, favicon, and apple-touch-icon wired in `frontend/index.html` and `frontend/manifest.webmanifest`.
- `frontend/index.html` top bar markup updated; `frontend/styles.css` tokens and components updated; grid wrappers added in `home.js`, `laporan.js`, `analytics.js`, `usaha.js`, `produk.js`, `main.js`.
- **No API contract changes, no database changes.**

### Phase 5.5 — Tests

- New `backend/tests/operations.test.js`: inventory purchase → opname → no-op opname → waste → movements, invalid waste input, cashier blocked from opname/waste but can purchase; expense list → void rules → report exclusion → second void 409; adding an existing registered user as cashier (wrong PIN 409, correct PIN links account, duplicate 409, session role updates).
- Backend: **36 tests, 36 pass** (`cd backend && npm test`).
- Frontend: **4 tests, 4 pass** (`cd frontend && npm test`); `node --check` on all frontend modules passes.
- Browser: all main screens at 320 / 360 / 390 / 768 / 1024 / 1440 px, light/dark, ID/EN — no page errors, no horizontal overflow, profile menu inside viewport, chips 40 px, no failed `/v1` requests in the tested flows.
- Financial cross-check against `backend/data/umkm-os.db`: revenue 256,000; COGS 85,901; gross 170,099; opex 55,000; net 115,099; margin 45%; 7 transactions — equal to the UI.

### Phase 5.6 — Documentation

Created: `docs/DEVELOPMENT/{FEATURE_AUDIT,IMPLEMENTATION_STATUS,DEVELOPMENT_LOG,DECISION_LOG,KNOWN_ISSUES}.md`, `docs/TECHNICAL/DESIGN_SYSTEM.md`, `docs/TECHNICAL/FRONTEND_GUIDE.md`, `docs/TECHNICAL/BACKEND_GUIDE.md`, `docs/FEATURES/USER_SETTINGS_GUIDE.md`, `docs/SECURITY/SECURITY_GUIDE.md`; updated `docs/TECHNICAL/PROJECT_STRUCTURE.md`, `README.md`, `CHANGELOG.md`, `docs/USER_SETTINGS_GUIDE.md`, `docs/IMPLEMENTATION_STATUS.md`, `docs/README.md`.

### Known limitations after session 5

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md) and [FEATURE_AUDIT.md](FEATURE_AUDIT.md) §1.9 and §3. Short list: no Excel/PDF import/export, no customers/suppliers/receivables/payables/invoices, no LLM, API error text stays Indonesian, no movement history screen, no category manager UI.

### Dev database note

The development database was not reset. Two audit records stay in it: a voided expense (`Uji audit`, 1,234) and a waste movement on "Cup plastik" (0.01 pcs). All temporary settings changes (name, avatar, business phone/address, default period, theme, language, formats, PIN) were reverted to their previous values.

---

## Session 6 — 2026-12-17 (v0.3.0): Excel export, demo environment, Google auth, maturity

### Phase 6.1 — Analytics Excel export

- New `backend/src/lib/xlsx.js` (ZIP via `node:zlib.deflateRawSync` + CRC32; OOXML workbook/worksheet/styles; inline strings; number formats Rp, percent, date, decimal, integer; frozen panes, autofilter, merged titles, column widths).
- `backend/src/services/analyticsExport.js` builds up to 7 sheets from `buildAnalyticsReport()` + detail queries with identical scope (`business_id`, `BETWEEN from AND to`, completed sales, recorded expenses, historical `hpp_snapshot`). Empty period → Executive Summary + Period Comparison only. Filename includes range and optional comparison.
- `analyticsRepository.js`: `exportTransactions`, `exportSaleItems`, `exportExpenses`, `productPerformance`. Route `GET /v1/analytics/export.xlsx` (owner). `http.js` + `middleware/security.js`: `sendBuffer` for binary responses.
- Frontend: export card + button on Analytics using the active filters, `fetch` + blob download, filename from `Content-Disposition`, toasts, i18n keys.
- `backend/tests/export.test.js`: 5 tests (custom + comparison, month/quarter/year vs report, empty period, RBAC/validation/isolation, large full year).

### Phase 6.2 — Demo environment

- Migration v3 (additive): `users.google_sub/google_email/google_linked_at` + unique partial index, `businesses.is_demo`, `oauth_states`, `oauth_codes`, `onboarding_events`, indexes `idx_audit_business_action`, `idx_audit_business_created`, `idx_transactions_void_of`, `idx_movements_business_date`.
- `backend/src/services/demoSeed.js` + CLI `backend/src/seedDemo.js`: fixed IDs, PRNG seed 20241217, 2024-01-01 → 2026-12-17 (capped at today), 8 products, 16 ingredients, 7 recipes, 9 categories, 16,300 transactions (8 voided), 27,063 items, 1,296 purchases, 19,376 movements, 530 expenses, 1,081 closings, 97 waste, 452 opname, 402 audit rows. Realistic growth, weekday/weekend, seasonal, cost, product lifecycle, cash differences; stock never negative; HPP snapshots from historical costs.
- Routes `POST /v1/auth/demo`, `POST /v1/demo/reset` (demo owner only). Reset keeps the business row, demo user, and sessions; deletes only demo child rows.
- Frontend: Try Demo on login/register, DEMO badge in top bar, demo reset card in Usaha.
- `backend/tests/demo.test.js`: 6 tests (coverage/relationships, totals/HPP/stock/closing integrity, analytics/export/simulator/dead-stock consistency, Copilot, isolation/reset, unavailable demo).

### Phase 6.3 — Google Sign-In / Sign-Up

- `backend/src/services/googleAuth.js`: `createGoogleClient` (auth URL, server-side code exchange, RS256 ID token verification via JWKS cache with key rotation, issuer/audience/expiry/iat checks), injectable fetch/now for tests.
- `backend/src/modules/googleAuthRoutes.js`: config, start, callback (state row + HttpOnly SameSite=Lax cookie, one-time use), exchange (one-time code → session), link start/status/unlink. No auto-merge by email; Google-only accounts cannot unlink. Config env `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `APP_ORIGIN`.
- Frontend: Continue with Google button on login and registration (shown only when enabled), return-URL handler in `main.js`, Google card in Settings → Keamanan, translated error toasts.
- `backend/tests/googleAuth.test.js`: 8 tests with a fake client and with real RSA keys + JWKS.

### Phase 6.4 — Copilot with demo data

- `backend/src/modules/insights.js`: added historical intents in front of the existing ones — two-year comparison, YTD vs same period last year, best net-profit month, ingredient cost increases from purchases, declining products (period over period), recommendations (labelled suggestions with basis). Existing intents kept; named-year periods now respected for product/expense/profit questions. Unknown questions return `understood: false`.
- Verified with demo data in `demo.test.js` and in the browser (chips: Omzet 2024 vs 2025, Bulan laba tertinggi, Produk menurun, Kenaikan harga bahan).

### Phase 6.5 — Audit log, RBAC, onboarding, backup/restore, notifications evaluation

- `backend/src/modules/audit.js`: `GET /v1/audit-logs` (owner only; limit/action/before cursor), `GET /v1/onboarding`, `POST /v1/onboarding/event`. No audit write/delete endpoints.
- Frontend: Usaha → Riwayat aktivitas (owner, filter, load more); Home → Langkah awal checklist (owners, hidden for demo and when complete); report-view event fired on Laporan/Analytics.
- `backend/tests/maturity.test.js`: 3 tests (audit detail/pagination/immutability/isolation, cashier RBAC matrix, onboarding).
- `scripts/backup.sh` (validated, checksum, history), `scripts/restore.sh` (validate, confirm, pre-restore safety backup, atomic replace), `scripts/db-check.mjs`. Tested with a temp copy of the dev DB.
- Notification center: evaluated and deliberately not built; existing data-driven surfaces cover the signals (documented in `docs/FEATURES/AUDIT_LOG_AND_BACKUP.md`).

### Phase 6.6 — Tests and browser verification

- Backend: **57 tests, 57 pass** (`cd backend && npm test`). Frontend: **4 tests, 4 pass** (`cd frontend && npm test`); `node --check` on changed modules.
- Dev server restarted on port 3000; migration v3 applied to the dev DB; `npm run seed:demo` added the demo business (existing businesses untouched).
- Browser (Playwright): auth screen Try Demo (Google hidden without credentials), register tab, Demo home with DEMO badge and no onboarding card, real owner onboarding 6/7 → completes after opening report and card disappears, real owner audit card with rows and no demo reset card, Analytics June-2025 export downloaded twice (previous and year-ago comparisons) with correct filenames/toasts and UI figures equal to the workbook (revenue 17,509,500; COGS 5,432,672; gross 12,076,828; expenses 6,119,000; net 5,957,828; 447 transactions), workbook checked with Python `zipfile`/`xml.etree` (7 sheets, formats 164–168, frozen panes, autofilters, 69,741 bytes), Copilot chips answered from demo data, demo reset with confirmation (16,300 transactions rebuilt) and audit filter `demo.reset`, Google error redirects and bogus exchange code show translated toasts and clean the URL, mocked `google_enabled: true` renders the Google button (G mark, href `/v1/auth/google/start`, divider) — 375/768/1280 px, no horizontal overflow on home/analytics/usaha/produk/login.
- Found and fixed during verification: duplicate separator in the export hint; `401` from `/v1/auth/google/exchange` was treated as session expiry (now a credential error); demo reset foreign-key failure on `businesses` (business row now updated in place).

### Phase 6.7 — Documentation

New: `docs/FEATURES/ANALYTICS_EXCEL_EXPORT.md`, `docs/FEATURES/DEMO_ENVIRONMENT.md`, `docs/FEATURES/GOOGLE_SIGN_IN.md`, `docs/FEATURES/AUDIT_LOG_AND_BACKUP.md`. Updated: `README.md`, `CHANGELOG.md`, `docs/README.md`, `.env.example`, `docs/API_DOCUMENTATION.md`, `docs/DATABASE_GUIDE.md`, `docs/DEVELOPMENT/{FEATURE_AUDIT,IMPLEMENTATION_STATUS,DEVELOPMENT_LOG,DECISION_LOG,KNOWN_ISSUES}.md`, `docs/TECHNICAL/{FRONTEND_GUIDE,BACKEND_GUIDE,PROJECT_STRUCTURE}.md`, `docs/SECURITY/{SECURITY_GUIDE,BACKUP_AND_RECOVERY}.md`, `docs/FEATURES/USER_SETTINGS_GUIDE.md`, `docs/VERSIONS_AND_DEPENDENCIES.md`.

### Known limitations after session 6

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Short list: live Google login needs credentials; no notification inbox/push; no customers/suppliers/receivables; no Excel import; no per-business restore; API errors remain Indonesian.
