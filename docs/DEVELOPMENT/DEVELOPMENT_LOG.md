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
