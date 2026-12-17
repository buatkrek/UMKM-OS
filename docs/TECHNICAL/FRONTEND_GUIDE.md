# FRONTEND GUIDE — UMKM OS v0.2.1

Detailed guide from session 4: [../FRONTEND_GUIDE.md](../FRONTEND_GUIDE.md). Design rules: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). This page lists the current module map and the session-5 additions.

## Stack

Static HTML + CSS + ES modules. No framework, no bundler, no npm dependencies. Served by `backend/` at `/` or by `frontend/serve.js` (proxies `/v1`).

## Files

| File | Role |
|---|---|
| `index.html` | Shell: skip link, top bar (brand mark, "UMKM OS" kicker, business name/meta, avatar button), profile menu, `#menuBackdrop`, `#view`, bottom navigation, toast |
| `styles.css` | All styles. Tokens in `:root` and `:root[data-theme="dark"]`; components; desktop rail + grids at `min-width: 1000px` |
| `src/main.js` | Start-up, routing (`go`), logout, unauthorized handler, preference-change re-render, `WIDE_VIEWS` set (adds `.wide` to `#view`) |
| `src/state.js` | In-memory `S`; `$`, `view()`; `resetSessionState()` clears account data on logout/expiry |
| `src/shell.js` | `applyStaticText`, `showChrome`, `paintChrome`, `refreshChrome`, `setActiveNav`, profile menu open/close/render |
| `src/navigation.js` | `go`, `logout` bridge for pages |
| `src/services/api.js` | `api(method, path, body)`; attaches bearer token; `CREDENTIAL_CHECKS` (`/v1/auth/login`, `/v1/auth/change-pin`) keep a 401 from being treated as session expiry |
| `src/services/session.js` | `loadMe()` → `/v1/auth/me`, applies server preferences + currency |
| `src/services/preferences.js` | Preference cache (`umkm_prefs_v1`), `applyPreferences`, `applyTheme`, `resolvedTheme`, `matchMedia` listener |
| `src/components/icons.js` | Inline SVG icon family (add `search`, `brand` in session 5) |
| `src/components/ui.js` | `esc`, `toast`, `pageHead`, `loadingView`, `errorView`, `emptyState`, `homeStat`, `insightCard`, formatting re-exports |
| `src/pages/auth.js` | Login/register + quick language/theme toggles; uses the new brand glyph |
| `src/pages/onboarding.js` | First business setup |
| `src/pages/home.js` | Hero, quick actions, stats, attention cards (skips `profit_today`), stock check, recent transactions; `.dash-grid` wrapper |
| `src/pages/catat.js` | Jual / Pengeluaran (form + recent list + owner void) / Bahan Masuk / Opname |
| `src/pages/produk.js` | Products/ingredients, search + empty state, forms, recipe editor, purchase, waste form, `.card-grid` |
| `src/pages/laporan.js` | 7/30-day summary, charts, CSV buttons, insights, dead stock, Copilot, simulator; `.report-grid` |
| `src/pages/analytics.js` | Period/compare filters, metrics, comparison, charts, daily table, insights; `.report-grid` |
| `src/pages/usaha.js` | Closing, history, staff, settings/security links, logout; `.usaha-grid` |
| `src/pages/settings.js` | Profile, appearance, language, business, security (imports `$`, `refreshChrome`, `initials`) |
| `src/i18n/{id,en,index}.js` | Dictionaries, `t()`, `fmtMoney`, `fmtNumber`, `fmtDate`, `fmtDateTime`, `monthLabel`; new keys for search, waste, expense list/void, skip link |

## Routing and state rules

- Routes are the five nav names plus `settings`; `settings` keeps `Usaha` highlighted.
- `WIDE_VIEWS = home, produk, laporan, analytics, usaha` get `.wide`; Catat and Settings stay in the narrower reading column.
- Changing preferences re-applies text/theme, repaints the top bar (`refreshChrome`), re-renders the current settings section or page; the analytics section is re-fetched from the server on entry.
- On logout or 401 session expiry: `clearSession()` + `resetSessionState()` + `renderAuth()`.
- Cart lives in `S.cart` only; cleared after save and on logout.

## Session-5 behaviour notes

- Search in Produk filters `.item-card[data-name]` on every keystroke without re-render; count shows `shown of total`; `#searchEmpty` appears when nothing matches.
- Waste form posts `{ product_id, qty, reason }` to `/v1/inventory/waste`, then reloads the list and shows a toast with remaining stock.
- Recent expenses come from `GET /v1/expenses?limit=10` (loaded with Catat); today's recorded rows show a void button when the user is the owner; void posts a reason.
- Theme: `html[data-theme]` drives tokens; `html[data-theme-mode]` keeps `system`.
- Dates in the top bar use `fmtDate` and now update without navigation.
- Desktop: the top bar has `margin-left: 208px`; `#view` uses `padding-left: 240px`; bottom nav becomes a left rail.

## Tests and checks

```bash
cd frontend && npm test          # 4 tests: dictionary parity, used keys, dynamic key families, insight codes
node --check src/main.js         # syntax check modules after edits
```

Browser checks are scripted with Playwright against the running app (not stored in the repository): login, every page, settings flows, theme/language persistence, new features, responsive overflow checks, and screenshot capture into `docs/screenshots/audit/`.

## Session 6 additions (v0.3.0)

| Area | Module(s) | Behaviour |
|---|---|---|
| Auth options | `pages/auth.js`, `state.js` (`S.authConfig`) | On the sign-in screen `GET /v1/auth/config` is fetched once; when `google_enabled`, a Google `<a href="/v1/auth/google/start">` button with the official G mark appears under an "atau / or" divider; when `demo_enabled`, a **Coba Demo / Try Demo** button (`POST /v1/auth/demo`) appears. Both are hidden when the server reports false — no fake buttons |
| Google return | `main.js` (`handleGoogleReturn`) | Reads `?google=ok&code=…` (exchange the one-time code via `POST /v1/auth/google/exchange`, store session, load `/v1/auth/me`, go home/onboarding), `?google=linked` (toast + Settings → Keamanan), `?google_error=<code>` (translated `google.error.*` toast; keeps an existing session). Always cleans the query string with `history.replaceState` |
| API helper | `services/api.js` | `/v1/auth/google/exchange` is in the credential-check set so a 401 shows the server message instead of forcing a session-expired logout |
| DEMO badge | `index.html` (`#demoBadge`), `shell.js` | `.badge.demo` in the top bar is visible only when `S.me.business.is_demo`; toggled in `paintChrome()` |
| Excel export | `pages/analytics.js` (`exportCard`, `exportExcel`) | Card above the period summary shows the active range/comparison and an owner-only **Export Excel** button. `readFilters()` + `validateFilters()` run first; `fetch('/v1/analytics/export.xlsx?' + computeQuery())` with the Bearer token; blob download; filename from `Content-Disposition`; toast with the filename or the server error; button disabled while preparing |
| Demo reset | `pages/usaha.js` (`demoCard`) | Visible only when owner and `S.me.business.is_demo`. Confirmation via `window.confirm`; `POST /v1/demo/reset`; clears cached report/analytics/dead-stock/insights/copilot/simulator/product lists, then reloads Usaha; toast shows the rebuilt transaction count |
| Audit log | `pages/usaha.js` (`auditCard`) | Owner-only card loaded with `GET /v1/audit-logs?limit=20[&action=]` alongside closings; filter select (distinct actions), rows with translated `audit.a.<action_key>` label (falls back to the raw action), date/time, actor, detail summary; "Muat lebih banyak" uses the `before` cursor and appends rows |
| Onboarding | `pages/home.js` | Owners fetch `GET /v1/onboarding`; the **Langkah awal** card shows done/todo steps and CTA buttons that set the right tab and navigate (settings business, produk produk/bahan, catat jual, laporan). Hidden for demo businesses and when `all_done`. `POST /v1/onboarding/event {event:"report_viewed"}` fires (fire-and-forget) from `enterLaporan` and `enterAnalytics` |
| Copilot chips | `pages/laporan.js` | Four additional chips: 2024 vs 2025 revenue, best profit month, declining products, ingredient cost increases (keys `copilot.q*` / `copilot.chip*`) |
| Google card | `pages/settings.js` (`googleCard`) | `GET /v1/auth/google/status` loaded with the settings bundle; link button calls `POST /v1/auth/google/link/start` and navigates to the returned URL; unlink confirms then posts and refreshes status + `loadMe` |
| State | `state.js` | Added `authConfig`, `flashGoogle`, `googleStatus`, `onboarding`, `auditLogs`, `auditActions`, `auditHasMore`, `auditNextBefore`, `auditFilter`; session data cleared in `resetSessionState` |
| Styles | `styles.css` | End-of-file section "Session 6": `.badge.demo`, `.auth-alt`, `.auth-divider`, `.btn.google` (+ dark theme), `.export-card/.export-row`, `.onboarding-card/.checklist/.check-row` with focus-visible outlines |
| i18n | `i18n/id.js`, `i18n/en.js` | New keys for auth/Google, demo, export, onboarding, audit actions, Copilot chips; parity test still passes (4/4) |

All new strings exist in both dictionaries. Test after frontend edits: `cd frontend && npm test` and `node --check` on changed modules.
