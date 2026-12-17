# FEATURE AUDIT — UMKM OS v0.2.1

**Audit date:** 2026-12-17 (session 5). **Branch:** `development/umkm-os-build`.
**Scope:** every page, tab, form, button, menu, setting, chart, report, export, and API route in `frontend/` and `backend/`.
**Method:** source review + `backend` and `frontend` automated tests + API calls through the running app + browser walkthrough with Playwright (mobile 390 px, 320 px, tablet 768 px, desktop 1440 px, light and dark, ID and EN) + direct SQL cross-check of the development database.

## Classification key

| Class | Meaning |
|---|---|
| **1. Fully functional** | UI + API + database persistence work and were verified (automated test and/or browser flow). |
| **2. Partially functional** | Works, but a real sub-case, role, or flow is missing. |
| **3. UI only / placeholder** | Visible in the UI, but no real effect or data. |
| **4. Broken** | Present but failed during the audit. |
| **5. Not implemented** | Not in this version. Requests for these appear in the brief; they are listed here so nobody assumes they exist. |

"Verified" below means: **A** = automated test (`backend/tests/*`, `frontend/tests/*`), **B** = browser flow with Playwright, **D** = direct database check, **API** = HTTP call through the app.

---

## 1. Feature matrix (after this audit)

### 1.1 Accounts, shell, navigation

| Feature | Class | Evidence | Notes |
|---|---|---|---|
| Sign in (phone + PIN) | 1 | A, B | Login, error toast, session token in `localStorage` |
| Register (phone, name, PIN) | 1 | A | UI form present; API tested |
| First-run business onboarding | 2 | A (API) | API tested; UI form renders. Not re-submitted in the browser during this audit |
| Sign out (profile menu, Usaha, Keamanan) with confirm | 1 | B | Now clears cart and other in-memory account data (`resetSessionState`) |
| Profile menu (6 links + logout) | 1 | B | Keyboard Escape closes it; fits 320 px after fix |
| Bottom navigation (5 items) | 1 | B | Becomes a left navigation rail at ≥1000 px |
| Skip-to-content link | 1 | B | New: keyboard users jump to `#view` |
| Theme/language quick toggles on sign-in screen | 1 | B | Cached locally before sign-in; account settings win after sign-in |

### 1.2 Beranda (Home)

| Feature | Class | Evidence | Notes |
|---|---|---|---|
| Today's profit hero (sales, expenses, gross profit, delta vs yesterday) | 1 | A, B | Fire-and-forget from `GET /v1/dashboard`; delta hidden when yesterday has no sales |
| Quick actions: Jual, Pengeluaran, Tutup Buku | 1 | B | Routes to Catat tabs / Usaha |
| Four summary cards (transactions, drawer, unpaid, best seller) | 1 | B | |
| "Perlu perhatian" insight cards | 1 | B | **Fixed:** today's profit card no longer duplicates the hero |
| Stock check list (low stock + expiring lots) | 1 | B | Negative stock (e.g. `-100 g`) is shown as recorded |
| Recent transactions (last 5) + owner void | 1 | A, B | Void asks for a reason; same-day and open-day only |

### 1.3 Catat

| Feature | Class | Evidence | Notes |
|---|---|---|---|
| Jual: product picker, cart stepper, clear cart | 1 | B | Cart is cleared on logout after fix |
| Jual: discount, total, cash received + exact button | 1 | A, B | Live total; change computed by API |
| Jual: payment methods cash / QRIS / transfer / other / unpaid | 1 | A | Receipt card after save |
| Jual: `client_id` idempotency | 1 | A | Prevents double save on retry |
| Pengeluaran: amount, category, paid-from, note | 1 | A, B | |
| **Pengeluaran: recent list + owner void** | **1 (new)** | A, B | Shows last 6 expenses; today's recorded expenses have a "Batalkan" button; void asks reason (A in `operations.test.js`, B in browser) |
| Bahan Masuk (purchase with unit conversion, expiry, note) | 1 | A, B | Unit cost and stock update |
| Opname (counted qty, reason, delta) | 1 | A, B | New automated tests; cashier hidden and blocked (403) |
| **Waste (discard ingredient)** | **1 (new UI)** | A, B | API existed but had **no UI** before this audit. Now: Produk → Bahan → "Buang / waste". Verified stock 199 → 198.99 pcs and a `waste` movement |
| Expense categories management (create/rename/delete) | 2 / 3 | API only | `POST /v1/categories` exists and is tested; **no UI** to add categories. Expenses only use the 5 seeded categories |

### 1.4 Produk & Bahan

| Feature | Class | Evidence | Notes |
|---|---|---|---|
| Product list (price, HPP, margin, badges, warnings) | 1 | B | Two-column card grid on desktop |
| **Search products / ingredients** | **1 (new)** | B | API already supported `?q`; UI now filters as you type, shows `n of total`, and an empty state with "Hapus pencarian" |
| Add / edit product, archive | 1 | A, B | Archive has confirm; **no unarchive UI** (API has no unarchive either) |
| Product categories | 2 / 3 | API only | `GET /v1/categories?kind=product` works; no UI to create categories; product form only selects existing ones |
| Ingredient add / edit, cost per unit, minimum stock | 1 | A, B | |
| Purchase form on ingredient card | 1 | A, B | |
| **Waste form on ingredient card** | **1 (new)** | A, B | |
| Recipe editor (yield, waste %, ingredients, computed HPP) | 1 | A, B | HPP = cost × (1 + waste%) ÷ yield; warning when ingredient price is 0 |
| Inventory movement history UI | 5 | — | `GET /v1/inventory/movements` exists and is tested; no screen lists movements |

### 1.5 Laporan → Ringkasan

| Feature | Class | Evidence | Notes |
|---|---|---|---|
| 7-day / 30-day range | 1 | B | |
| Estimated profit hero, gross profit, transactions, cash, unpaid | 1 | A, D | Value cross-checked against SQL |
| Daily sales bar chart | 1 | B | CSS bars, no chart library |
| Top products (gross profit, qty, revenue) | 1 | A, B | Revenue is pre-discount `line_total` (documented) |
| Expenses by category with share | 1 | A, B | Voided expenses excluded |
| CSV export: sales, expenses, products | 1 | A, API | Verified `text/csv`, BOM, filename, 7/4/6 rows |
| Insight cards (rule-based) | 1 | A, B | Localized via `code`/`params` |
| Dead Stock Rescue list (expiring lots, slow products, slow ingredients) | 2 | A, B | Real SQL calculation and suggestions; no "mark as done" or outcome tracking. Suggestion "catat waste" is now actionable in Produk → Bahan |
| Business Simulator (price, volume, ingredient cost, discount, break-even) | 1 | A, B | Real calculation; result verified in browser (revenue 256,000 → 295,680; profit 115,099 → 150,484) |
| AI Business Copilot | 2 | A, B | **Rule-based** Q&A (profit, products, expenses, stock, pricing hint); **no LLM is connected** and the UI says so. Unknown questions get a guidance message |
| Insight feedback (`POST /v1/insights/feedback`) | 2 | A | Audit-log storage only; **no UI buttons** for helpful / not helpful |

### 1.6 Laporan → Analitik

| Feature | Class | Evidence | Notes |
|---|---|---|---|
| Periods: Harian, Mingguan, Bulanan, Kuartalan, Tahunan, Kustom | 1 | A, B | ISO week Mon–Sun; custom max 366 days |
| Comparison: previous period, year ago, custom A vs B | 1 | A, B | Incomplete period compares with same elapsed days |
| Date anchor, validation messages (reversed range, missing custom dates, > 366 days) | 1 | A, B | Invalid range shows toast, sends no request |
| Net profit hero + 8 metric cards + extra details | 1 | A, B, D | **DB cross-check 1–17 Dec 2026:** revenue 256,000; COGS 85,901; gross 170,099; opex 55,000; net 115,099; margin 45%; 7 transactions — identical to UI |
| Comparison bars, change badges (%, delta, points) | 1 | A, B | |
| Daily trend chart, monthly comparison chart, best/worst day, daily table (show all days) | 1 | A, B | Dense and >62-day modes |
| Top products, insight cards, formula note | 1 | A, B | |
| Voided sales and expenses excluded; unpaid included and shown separately | 1 | A, D | Verified after voiding a test expense |

### 1.7 Usaha

| Feature | Class | Evidence | Notes |
|---|---|---|---|
| Closing preview (opening, cash sales, cash expenses, expected) | 1 | A, B | |
| Close day (counted cash, note required for difference, tolerance) | 1 | A, B | |
| Closing history (14 last days) | 1 | A, B | |
| Staff list + add cashier | 1 | A, B | New API test: adding an existing registered user with the correct PIN keeps their PIN/account; wrong PIN → 409; duplicate → 409 |
| Links to business settings and security | 1 | B | |
| Logout | 1 | B | Confirm dialog |
| Staff remove / change role / reset staff PIN | 5 | — | Not implemented |

### 1.8 Settings (Pengaturan)

| Setting | Class | Evidence | Notes |
|---|---|---|---|
| Profile: view name, phone (read-only), email, avatar; account card | 1 | A, B | |
| **Profile: save changes** | **1 (fixed)** | A, B | **Was class 4 (broken):** `settings.js` used `$()` without importing it → "Profil tersimpan" never appeared; toast said `$ is not defined`. Fixed; verified name + avatar save, persists after reload |
| Profile: live avatar initials preview while typing name | 1 (new) | B, code | Updates all avatar choices |
| Top bar name/avatar update right after save | 1 (fixed) | B | `refreshChrome()` added |
| Email validation + uniqueness | 1 | A, B | API enforced |
| Avatar photo upload | 5 | — | Presets only |
| Email verification | 5 | — | No provider |
| Theme: Terang / Gelap / Ikuti sistem, instant switch | 1 | B | `data-theme` + `data-theme-mode` |
| Theme persistence after refresh and after logout + re-login | 1 | B | Verified dark → reload → logout (login screen dark) → login (dark) |
| System theme follows device changes | 1 | Code + A | `matchMedia` listener; `system` resolves to light on this device |
| Date format (DD MMM YYYY, DD/MM/YYYY, YYYY-MM-DD) | 1 | B | **Fixed:** top bar now re-formats immediately (`refreshChrome()` in preference listener) |
| Number format (id-ID, en-US) | 1 | B | Live sample updates |
| Language: Indonesia / English, instant switch | 1 | B, A | All UI strings, insight cards, dates, Copilot answers |
| Language persistence after refresh and re-login | 1 | B | Stored per user on the server |
| No mixed-language screens | 2 | B | UI text is fully translated. **Exception:** API validation / error messages are Indonesian only (documented known issue) |
| Business: name, phone, address | 1 | A, B | Saved via `PATCH /v1/business`; reverted test values in the dev DB |
| Business: time zone (WIB/WITA/WIT) and day start hour | 1 | A, B | "Today" is derived from both; UI refreshes derived dates after save |
| Business: cash tolerance | 1 | A | Used by Guardian alert |
| Business: currency | 2 | A, B | **IDR only** by design; the field is now a disabled read-only input instead of a fake one-option dropdown |
| Business: default report period | 1 | B | **Fixed:** changing it updates the Analytics period immediately in the same session; persists |
| Cashier sees business settings read-only | 1 | A, B | API blocks `PATCH /v1/business` with 403 |
| Security: change PIN (old + new + repeat, mismatch check, confirm) | 1 | A, B | **Was class 4 (broken):** wrong old PIN returns 401 and the API helper treated it as session expiry, logging the user out. Fixed in `frontend/src/services/api.js` (`/v1/auth/login` and `/v1/auth/change-pin` are credential checks, not session expiry). Verified: wrong old PIN shows inline "PIN lama salah." and keeps the session; change 1234 → 1235 → back 1234, other sessions revoked |
| Security: active session list (current marker, active/revoked) | 1 | A, B | No tokens exposed |
| Security: revoke other sessions with confirm | 1 | A, B | Verified 2 active → 1 |
| Security: logout | 1 | B | |
| One user's settings never affect another user's | 1 | A | `settings.test.js`: owner vs other owner vs cashier; preferences, profile, email, theme isolated |
| Account deletion / data export (privacy) | 5 | — | CSV export covers sales, expenses, products only |

### 1.9 Modules named in the audit brief that are **not implemented** in this version

These are not bugs; they are scope gaps. They must not be described as existing features.

| Requested area | Class | Current state |
|---|---|---|
| Data Center: Excel `.xlsx` import / export | 5 | Only CSV export (sales, expenses, products) exists |
| Data Center: import wizard, validation report, duplicate detection, error reporting | 5 | Sales/expenses accept an optional `client_id` for idempotency (not an import tool) |
| Data Center: PDF reports | 5 | Not implemented |
| Data Center: backup and restore UI | 2 | `scripts/backup.sh` backs up the SQLite file (CLI only); no UI restore |
| Accounts receivable (customers, payments against unpaid sales, aging) | 2 | Only an `unpaid` payment method flag and `unpaid_total` in reports; no customer records, no settlement flow |
| Accounts payable | 5 | Not implemented |
| Customers | 5 | Not implemented |
| Suppliers / purchase orders | 5 | Stock purchases record quantity and cost only |
| Invoices / quotations | 5 | Receipt number on sales only |
| Cash and bank accounts (multiple accounts, transfers) | 2 | Single cash drawer per outlet; expenses can be paid from `till` or `other` (no balance tracking for `other`) |
| Multiple outlets UI | 2 | Data model + `outlet_id` exist; one default "Outlet Utama"; no UI to add/manage outlets |
| Audit log viewer | 2 | Audit entries written; no read API/UI |
| Multi-item discount per line, tax, service charge | 5 | Order-level discount only |
| Offline mode / sync | 5 | Not implemented |
| PWA install + original app icons | 1 (new) | Manifest icons, favicon, apple-touch icon added this audit; no service worker/offline cache |
| LLM-powered Copilot/insights, receipt OCR, voice input, OTP, billing | 5 | Not implemented (need providers and credentials) |
| Flutter Android client | 5 | Not present in this repository |

---

## 2. Bugs found and fixed in this audit

| # | Feature | Current behavior (before) | Expected behavior | Root cause | Files involved | Backend / DB changes | Tests |
|---|---|---|---|---|---|---|---|
| B-1 | Settings → Profile save | Toast `$ is not defined`; nothing saved | Saves name/email/avatar, updates top bar, persists | `$` used in `settings.js` handlers but not imported from `state.js` | `frontend/src/pages/settings.js` | None | Browser save + reload + revert; `settings.test.js` (API) |
| B-2 | Settings → Preferensi usaha save, Change PIN | Same `$ is not defined` error (shared handler code) | Form submits, values persist | Same as B-1 | `frontend/src/pages/settings.js` | None | Browser business save + revert; PIN change flow |
| B-3 | Security → Change PIN with wrong old PIN | User was signed out and sent to the login screen; inline error never appeared | Show inline "PIN lama salah." and stay signed in | API helper treated **every** 401 as session expiry; wrong old PIN is legitimately 401 | `frontend/src/services/api.js` | None (API contract unchanged, 401 kept) | Browser: wrong old PIN → inline notice, session kept, `settings.test.js` API 401 |
| B-4 | Top bar after changing date format / language / profile | Top bar date and avatar stayed in the old format until navigation | Refreshes immediately | `applyStaticText()` and `renderSettings()` do not repaint the top bar | `frontend/src/main.js`, `frontend/src/shell.js` | None | Browser: format → top bar "17/12/2026" immediately |
| B-5 | Default report period | Changing it had no effect until full reload | Analytics opens with the new default in the same session | Analytics state is set once at start-up | `frontend/src/pages/settings.js` | None | Browser: default weekly → Analytics chip "Mingguan" active |
| B-6 | Logout / session expiry state | Cart items and loaded lists survived logout | Account data is cleared on logout | `clearSession()` only cleared token/profile/settings | `frontend/src/state.js`, `frontend/src/main.js` | None | Browser: add to cart → logout → login → cart empty |
| B-7 | Profile menu at 320 px | Panel clipped 3 px off-screen | Fits inside the viewport | `width: min(300px, calc(100vw - 24px))` counts the scrollbar | `frontend/styles.css` | None | Browser: left = 12 px at 320 px |
| B-8 | Filter chips (Laporan, Analitik) | 36 px tall | Touch target ≥ 40 px | `min-height: 36px` | `frontend/styles.css` | None | Browser: measured 40 px |
| B-9 | Home "Perlu perhatian" | "Estimasi laba hari ini" card repeated the hero above it | Shows other actionable insights | No filter on `profit_today` | `frontend/src/pages/home.js` | None | Browser home screenshot |
| B-10 | Currency field in business settings | One-option `<select>` looked like a choice that did nothing | Read-only field showing fixed IDR | Decorative control | `frontend/src/pages/settings.js` | None | Browser: input disabled, `value = IDR` |
| B-11 | English insight titles | "1 ingredients or products are low in stock", "1 items" | Grammar-safe text for any count | Pluralized templates | `frontend/src/i18n/en.js` | None | `i18n.test.js` parity |
| B-12 | Waste recording | Dead Stock Rescue told owners to "catat sebagai waste", but **no screen** could record waste | Owner can record waste and stock drops | Frontend missing for existing API | `frontend/src/pages/produk.js`, `frontend/src/i18n/{id,en}.js` | None (API existed) | `operations.test.js` + browser (199 → 198.99 pcs) |
| B-13 | Expense correction | APIs for listing and voiding expenses existed; UI had no list and no void button | Owners can see recent expenses and void today's mistakes | Frontend missing for existing APIs | `frontend/src/pages/catat.js`, `frontend/src/i18n/{id,en}.js` | None | `operations.test.js` + browser (recorded → voided) |
| B-14 | Product/ingredient search | API supported `?q`, UI had no search box | Filter list as you type | Frontend missing | `frontend/src/pages/produk.js`, `frontend/src/i18n/{id,en}.js` | None | Browser: "mie" → 1 of 10; no match → empty state; clear restores 10 |

No database migration was needed for this audit. Migration v2 from session 4 remains the latest. The development database was not reset or deleted.

## 3. Incomplete features: what is still needed

| Feature | Current behavior | Expected behavior | Required work |
|---|---|---|---|
| Product / expense category management | Seeded categories only; API `POST /v1/categories` works | Create and rename categories from the UI | Frontend: category manager in Produk and Catat; Backend: add rename/archive endpoints; Tests: CRUD + duplicate name |
| Unarchive product / delete staff | Archive and add only | Restore archived products; deactivate staff | Backend endpoints + audit; frontend buttons; tests |
| Arabic-style settlement of unpaid sales (receivables) | `unpaid_total` reported; no way to mark a sale paid | Record payment against an unpaid sale | Backend: payment table + endpoint; DB migration v3; UI in Laporan/Catat; tests (partial payment, overpay, void) |
| Inventory movement history | API exists | Screen showing purchases, sales, adjustments, waste per item | Frontend list with filters; no backend change |
| Insight feedback buttons | API exists | "Membantu / Tidak" buttons on insight cards | Frontend buttons calling `/v1/insights/feedback` |
| Onboarding UI in browser | API tested | New account creates business in the browser | Browser test of register → onboarding → home; no code change expected |
| Excel import/export, PDF, Data Center | Not present | Import/export with validation report | New backend parsing/export modules + UI; needs a decision on format details; PDF needs a generator |
| API error localization | Indonesian messages only | Errors follow UI language | Error code catalog on the backend + frontend mapping; do not translate free-form validation strings ad hoc |
| Dead Stock workflow tracking | List + suggestion text | Mark suggestion as done / dismissed, see outcome | Audit or new table + UI; tests |
| Email verification, avatar upload, LLM, OCR, OTP, billing, multi-outlet UI, offline | Not present | See product roadmap | Provider/architecture decisions first (see `KNOWN_ISSUES.md`) |

## 4. Verification summary (this audit)

| Check | Result |
|---|---|
| Backend tests (`cd backend && npm test`) | **36 tests, 36 pass** (33 before + 3 new in `operations.test.js`) |
| Frontend tests (`cd frontend && npm test`) | **4 tests, 4 pass** |
| `node --check` on all frontend modules | Pass |
| API calls via the running app | No 4xx/5xx during the analytics, report, simulator, Copilot, settings, and new-feature flows |
| Browser page errors | None on all visited screens and viewport sizes |
| Horizontal overflow | None at 320, 360, 390, 768, 1024, 1440 px (home, produk, catat, laporan, analytics, usaha, settings) |
| Dark / light / EN / ID | Checked on mobile and desktop screenshots; theme and language persist after reload and re-login |
| DB cross-check of financial figures | Match: revenue 256,000; COGS 85,901; gross 170,099; opex 55,000; net 115,099; margin 45%; 7 transactions |
| Dev data left in the demo database | One voided test expense (`Uji audit`, 1,234), one waste movement on "Cup plastik" (0.01 pcs). No demo values were reset |

## 5. Screenshots (before / after)

Folder: `docs/screenshots/audit/before/` and `docs/screenshots/audit/after/`.

| Screen | Before | After |
|---|---|---|
| Sign in (390 px) | `before/01-login-mobile.png` | `after/01-login-mobile.png` |
| Home (390 px) | `before/02-home-mobile.png` | `after/02-home-mobile.png` |
| Analytics (390 px) | `before/06-analytics-mobile.png` | `after/07-analytics-mobile.png` |
| Analytics (1440 px) | `before/11-analytics-desktop.png` | `after/11-analytics-desktop.png` |
| Home (1440 px) | `before/10-home-desktop.png` | `after/09-home-desktop.png` |
| Products (1440 px) | — | `after/12-produk-desktop.png` |
| Dark theme (1440 px) | — | `after/30-home-dark-desktop.png`, `after/31-analytics-dark-desktop.png` |
| English + dark (1440 px) | — | `after/32-home-dark-en-desktop.png`, `after/33-analytics-dark-en-desktop.png` |
| Small phone (320 px) | — | `after/27-home-320.png`, `after/28-analytics-320.png` |
| Tablet (768 px) | — | `after/29-analytics-tablet.png`, `after/34-home-tablet-dark-en.png` |
| New search / waste / expense list | — | `after/21`–`after/24` |

See [DESIGN_SYSTEM.md](../TECHNICAL/DESIGN_SYSTEM.md) for the visual rules and [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) for the change record.

---

## Session 6 addendum (v0.3.0, 2026-12-17)

This addendum lists what changed after the session-5 audit. The section above remains the session-5 record.

### New and changed surfaces (all checked in the browser)

| Surface | Status | Evidence |
|---|---|---|
| Login / Register: **Coba Demo / Try Demo** button + hint | WORKING | Shown only when `demo_enabled`; creates a demo session and opens Kedai Rasa Nusantara with the toast "Anda masuk ke lingkungan DEMO…" |
| Login / Register: **Lanjutkan dengan Google / Continue with Google** button | WORKING (hidden without credentials) | Rendered when `/v1/auth/config` reports enabled (verified with mocked config: G mark, divider, href `/v1/auth/google/start`); hidden on the real dev server (no credentials). Live Google round-trip not tested |
| DEMO badge in the top bar | WORKING | Visible on demo sessions only; hidden for "Warung Bu Sari" |
| Analytics → **Export Excel** card + button | WORKING | Downloaded June-2025 exports with previous and year-ago comparison; filename, toast, and workbook figures equal to the screen and database |
| Usaha → **Lingkungan Demo** reset card | WORKING | Demo owner only; confirm dialog; reset rebuilt 16,300 transactions; audit row `demo.reset`; real owner sees no card (403 from API) |
| Usaha → **Riwayat aktivitas** audit card | WORKING | Owner only; rows with translated labels, actor, time; filter select; cursor "load more" present when more rows exist; cashiers get 403 and no card |
| Home → **Langkah awal** onboarding card | WORKING | Real owner showed 6/7; clicking the report step opened Laporan, marked `report_viewed`, and the card disappeared on return. Demo business and completed accounts show no card |
| Settings → Keamanan → Google account card | WORKING / hidden when unconfigured | No card on the dev server without Google env (expected); API status endpoint tested |
| Laporan → Copilot chips (4 new) | WORKING | Answers returned with demo figures (2024 vs 2025 revenue, best month, declining products, ingredient cost increases); existing chips and free-text questions still work |
| Error redirects (`?google_error=…`, bad `?google=ok&code=…`) | WORKING | Translated toasts, address bar cleaned, existing session kept on link errors; bogus exchange code shows the Google expiry message |

### Gaps closed since session 5

- Excel `.xlsx` export (Analytics, selected filters) — implemented with 7 worksheets, formatting, and tests (`docs/FEATURES/ANALYTICS_EXCEL_EXPORT.md`).
- Onboarding checklist UI and report-view tracking — implemented.
- Audit log UI (read-only history) — implemented.
- Backup/restore workflow — scripts implemented and tested; no scheduling/off-site copy yet.
- Google sign-in — implemented structurally and tested with a fake client + real token verification; needs Google Cloud credentials.
- Demo dataset that supports historical questions — implemented (2024–2026, deterministic).

### Still missing or externally blocked (after session 6)

| Item | Status | Note |
|---|---|---|
| Live Google OAuth with real credentials | BLOCKED — external config | Needs Google Cloud OAuth client, redirect URIs, env vars (see `docs/FEATURES/GOOGLE_SIGN_IN.md`) |
| Notification inbox / push / email | NOT BUILT (evaluated) | Existing Home Guardian cards, stock check, Dead Stock list, and Copilot cover the signals; inbox needs read state and channels |
| Excel import, PDF reports, Data Center | NOT STARTED | Out of scope for session 6 |
| Customers, suppliers, receivables, payables, invoices | NOT STARTED | Modules do not exist in the data model |
| Inventory movement history UI, category manager UI, unarchive product, remove staff, insight feedback buttons | NOT STARTED | APIs exist for several of these |
| API error-message localization | NOT STARTED | Errors stay Indonesian |
| Per-business restore, scheduled backups, off-site copies | NOT STARTED | Restore is a full-database operator script by design |
| LLM Copilot, OCR, voice, OTP/email verification, billing, multi-outlet UI, offline sync, Flutter app | NOT STARTED | Unchanged from session 5 |
| HTTPS production deployment, CI, monitoring | NOT STARTED | Deployment phase |
| PR creation to main | BLOCKED | No `gh` CLI or GitHub token in this environment; push to the development branch works |
