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
