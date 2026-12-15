# FRONTEND GUIDE

**Applies to:** v0.2 frontend in `frontend/`. Zero npm dependencies, ES modules, no build step.

## How it runs

Two ways:

1. **Single origin (default, used in this repo):** the backend serves `frontend/` as static files. Run `cd backend && npm start` and open `http://localhost:3000`.
2. **Standalone dev server:** `cd frontend && npm start` (port 5173). `serve.js` serves `frontend/` and proxies `/v1`, `/healthz`, `/readyz` to `API_ORIGIN` (default `http://127.0.0.1:3000`). Start the backend first.

Environment for `serve.js`: `FRONTEND_PORT` (5173), `FRONTEND_HOST` (0.0.0.0), `API_ORIGIN` (http://127.0.0.1:3000).

No bundler, no transpiler, no `npm install`. The browser loads `/src/main.js` as a module.

## Files

| File | Role |
|---|---|
| `index.html` | Static shell: top bar (`#topbar`, `#profileBtn`, `#profileAvatar`, `#profileMenu`, `#menuBackdrop`), `#view`, bottom nav (`[data-nav]` buttons with `data-i18n` labels), `#toast`, `<script type="module" src="/src/main.js">` |
| `styles.css` | Design tokens + components. Light is `:root`, dark is `:root[data-theme="dark"]`. All colors come from CSS variables (no hard-coded hex in components) |
| `manifest.webmanifest` | PWA manifest (name, colors, standalone; no icon files yet) |
| `src/main.js` | Bootstrap: `initPreferences()`, profile menu toggle, nav wiring, preference-change listener, `go(name)`, `logout()`, `renderView()` |
| `src/state.js` | `S` (client state), `$` (getElementById), `view()` |
| `src/navigation.js` | `go()` and `logout()` bridge so pages never import `main.js` |
| `src/shell.js` | `applyStaticText()`, `showChrome()`, `setActiveNav()`, `renderProfileMenu()`, `toggleMenu()`, `closeMenu()` |
| `src/components/icons.js` | `ICONS` map and `icon(name, className)` inline SVG |
| `src/components/ui.js` | `esc`, `initials`, `addDays`, `daysBetween`, `numVal`, `toast`, `on`, `each`, `methodLabel`, `roleLabel`, `pageHead`, `loadingView`, `errorView`, `emptyState`, `homeStat`, `insightCard`/`insightText` |
| `src/services/api.js` | `api(method, path, body)`, `authToken()`, session helpers, 401 handler |
| `src/services/session.js` | `loadMe()`: loads `/v1/auth/me` and applies server preferences + business currency |
| `src/services/preferences.js` | Preference cache (`localStorage` key `umkm_prefs_v1`), theme resolution (`light`/`dark`/`system`), `onPreferencesChange` |
| `src/i18n/index.js` | `t(key, params)`, `fmtMoney`, `fmtNumber`, `fmtPct`, `fmtDate`, `fmtDateTime`, `monthLabel`, `hasKey` |
| `src/i18n/id.js`, `en.js` | Flat dictionaries (same keys in both) |
| `src/pages/auth.js` | Login/register screen, language + theme quick toggles |
| `src/pages/onboarding.js` | First business setup |
| `src/pages/home.js` | Today summary, quick actions, stock/expiry alerts, recent sales |
| `src/pages/catat.js` | Sale, expense, stock-in, and stock-count tabs; cart and receipt |
| `src/pages/produk.js` | Menu products, ingredients, recipes, stock |
| `src/pages/laporan.js` | Reports tab "Ringkasan": 7/30-day summary, chart, top products, expense categories, CSV, insights, dead stock, Copilot, simulator |
| `src/pages/analytics.js` | Reports tab "Analitik": period + comparison filters, metric cards, comparison bars, trend chart, monthly comparison, best/worst day, daily table, top products, insights, formula note |
| `src/pages/usaha.js` | Day closing, closing history, staff, links to settings and security, logout |
| `src/pages/settings.js` | Sections: profile, appearance, language, business, security |

## Routing

`main.js` keeps `S.view` and calls the page function for the view:

| `go(name)` | Page |
|---|---|
| `home` | `renderHome()` |
| `catat` | `enterCatat()` |
| `produk` | `enterProduk()` |
| `laporan` | `enterLaporan()` (delegates to `enterAnalytics()` when `S.laporanTab === "analytics"`) |
| `usaha` | `enterUsaha()` |
| `settings` | `enterSettings()` (opens the section in `S.settingsSection`) |

There is no URL routing; a 401 clears the session and shows `renderAuth()`.

## State and data flow

- `S` holds token, `me`, current view, cached lists, report data, analytics filter state (`S.analytics`), settings, profile, sessions, and menu state.
- All API calls go through `api()` in `services/api.js`. It adds `Authorization: Bearer <token>`, parses JSON errors, and on 401 (when a token existed) clears the session and calls the unauthorized handler.
- Page render functions build HTML strings. Every dynamic value passes through `esc()`. Event handlers are attached after `innerHTML` with `on(id, event, fn)` / `each(selector, event, fn)`.
- After a mutation the page reloads its data or re-renders from updated state (`renderSettings()`, `renderLaporanSummary()`, `renderAnalytics()`).

## Theme (light / dark / system)

- `preferences.js` resolves the effective theme and sets `document.documentElement.dataset.theme` (`light` or `dark`) and `data-theme-mode` (`light`, `dark`, or `system`).
- `data-theme="dark"` activates the dark token set in `styles.css`. Components only use tokens, so both themes work without per-component overrides.
- In `system` mode the app listens to `matchMedia("(prefers-color-scheme: dark)")` and updates live.
- The `<meta name="theme-color">` value follows the resolved theme (browser UI color).
- `localStorage` cache `umkm_prefs_v1` gives the correct theme/language on first paint, before `/v1/auth/me` answers.
- Server value is the source of truth: on sign-in `loadMe()` applies `me.preferences`.

## Preferences sync

1. User changes a setting in Settings (e.g. theme). The UI applies it immediately via `applyPreferences({...getPreferences(), theme})`.
2. The page calls `PATCH /v1/settings` with only the changed keys.
3. On success `S.settings` and `S.me.preferences` are updated. On failure the previous server values are restored and a toast shows the error.
4. `onPreferencesChange` in `main.js` re-renders the current view so text, dates, numbers, and the top bar use the new language/format right away.

## Adding a page

1. Create `src/pages/<name>.js` exporting an `enter<Name>()` function that sets `setActiveNav`, loads data, and renders into `view()`.
2. Import it in `main.js` and add it to `renderView()` and `go()`.
3. Add all new text keys to both `frontend/src/i18n/id.js` and `en.js`.
4. Use existing tokens/classes from `styles.css`; add new classes with tokens, not raw colors.
5. Use `icon("name")` from `components/icons.js`; add new icons to `ICONS` if needed.
6. Run `cd frontend && npm test` (i18n checks) and `node --check` on changed files.

## Charts

Charts are pure HTML/CSS bars (no library):

- `laporan.js`: `.vchart` daily sales bars (7 or 30 days).
- `analytics.js`: `.vchart.vpair` daily revenue (thick) and net profit (thin); `.vchart.xlong` switches to revenue-only bars above 62 days; `.mchart` paired monthly bars; `.compare-bars` and `.hbar-track` horizontal bars.
- Every bar has a `title` tooltip with the formatted value; each chart has an aria label.

## Accessibility and mobile rules

- Mobile-first: layout works from 320 px; content max-width 720 px.
- Touch targets: buttons and inputs are at least 38–48 px tall.
- Icons are `aria-hidden` SVG; icon-only buttons have `aria-label`; selected chips/radios expose `aria-pressed`/`aria-checked` state via native inputs or attributes.
- `:focus-visible` outlines are defined globally. `prefers-reduced-motion` disables transitions and animations.
- Dialogs are native `window.confirm` for sensitive actions (logout, change PIN, revoke sessions).
- The UI never trusts the client for permissions: owner-only pages check `S.me.role` for display, and the API enforces roles.

## Tests

`frontend/tests/i18n.test.js` (run `cd frontend && npm test`):

1. `id` and `en` have identical keys, non-empty strings, and matching `{placeholder}` names.
2. Every literal `t("...")` and `data-i18n="..."` key in `src/` and `index.html` exists in both dictionaries.
3. Dynamic key families used by templates exist (periods, comparisons, settings sections, themes, avatars, time zones, dead-stock suggestions).
4. Every insight `code` and `action_code` used by the backend has `insights.<code>.title/body` and `insights.action.<code>` in both languages.

There are no browser automation tests in the repo; UI flows are checked in a real browser and screenshots are kept in `docs/screenshots/`.

## Known limits

- No URL routing/deep links; a refresh returns to Home.
- Session token lives in `localStorage` (see SECURITY_GUIDE.md).
- Validation error messages from the API are Indonesian only; insight/Copilot text is localized (see INTERNATIONALIZATION_GUIDE.md).
- No photo avatar upload; avatars are 6 color presets.
- Copilot answers come from backend rules (no LLM).
