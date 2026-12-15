# PROJECT STRUCTURE

This file replaces the v0.1 structure note. The project is now split into a top-level `backend/` and a top-level `frontend/`. The old single-folder layout (`apps/backend/{src,tests,public}`) was moved with `git mv`; the old monolithic client is archived at `docs/archive/frontend-app-v0.1.js`.

## Top level

```
umkm-os/
├── README.md                  project overview and quick start
├── CHANGELOG.md               version history
├── CONTRIBUTING.md            workflow and conventions
├── LICENSE                    MIT (existing, © 2026 buatkrek)
├── .env.example               environment variable placeholders only
├── .gitignore                 ignores .backups/, .env, node_modules, *.db
├── .backups/                  local timestamped backups (not in Git)
├── backend/                   Node.js API (zero npm dependencies)
├── frontend/                  Browser SPA (zero npm dependencies, ES modules)
├── docs/                      blueprint, guides, screenshots, archive
└── scripts/                   dev.sh, test.sh, backup.sh
```

## backend/

```
backend/
├── package.json               scripts: start, dev, test, migrate, seed (no dependencies)
├── src/
│   ├── index.js               process entry (reads config, starts HTTP server)
│   ├── server.js              buildApp() + startServer()
│   ├── http.js                router: middleware, auth, body limit, static, errors
│   ├── config/index.js        loadConfig(): PORT, HOST, DB_PATH, FRONTEND_DIR,
│   │                          SERVE_FRONTEND, SESSION_TTL_HOURS, MAX_BODY_BYTES
│   ├── db.js                  openDb, tx(), audit()
│   ├── migrations.js          append-only schema (v1 initial, v2 profile/settings/analytics)
│   ├── migrate.js             CLI: apply pending migrations and print them
│   ├── seed.js                CLI: development sample data (empty DB only)
│   ├── services.js            business/outlet/date/closed-day helpers
│   ├── errors.js              AppError + helpers (badRequest, forbidden, ...)
│   ├── lib/                   hpp, money, dates, crypto, stock, validate
│   ├── middleware/            security (headers), auth, rateLimit, staticFiles
│   ├── repositories/          analyticsRepository.js, settingsRepository.js
│   ├── services/              periods.js, analyticsService.js, analyticsInsights.js,
│   │                          reportService.js, settingsService.js
│   ├── controllers/           analyticsController.js, settingsController.js
│   └── modules/               auth, catalog, sales, expenses, inventory, closing,
│                              reports (route-only), insights
├── tests/                     helpers.js, hpp.test.js, api.test.js,
│                              analytics.test.js, settings.test.js
└── data/                      SQLite file at runtime: umkm-os.db (ignored)
```

## frontend/

```
frontend/
├── package.json               scripts: start, dev, test (no dependencies)
├── serve.js                   optional static dev server + /v1 proxy to the API
├── index.html                 app shell: top bar, profile menu, view, bottom nav
├── styles.css                 design tokens (light/dark), components, charts
├── manifest.webmanifest       PWA manifest (no icon files yet)
├── src/
│   ├── main.js                bootstrap, router (go), preference listener, profile menu
│   ├── state.js               in-memory client state S, $, view()
│   ├── navigation.js          go()/logout() bridge (set by main.js)
│   ├── shell.js               chrome, static text, profile menu, active nav
│   ├── components/            icons.js (SVG), ui.js (esc, toast, insightCard, ...)
│   ├── services/              api.js, session.js, preferences.js
│   ├── i18n/                  id.js, en.js, index.js (t, formatters, monthLabel)
│   └── pages/                 auth, onboarding, home, catat, produk,
│                              laporan, analytics, usaha, settings
└── tests/                     i18n.test.js (key parity, used keys, insight codes)
```

## docs/

| Path | Contents |
|---|---|
| `01-…` to `11-…`, `phase-1/`, `PRODUCT/` | Original blueprint and research kit (kept, not rewritten) |
| `TECHNICAL/`, `SECURITY/` | Technical and security background docs (some describe the v0.1 layout) |
| `README.md` | Documentation index |
| `PROJECT_STRUCTURE.md` | This file |
| `GETTING_STARTED.md`, `DEPLOYMENT_GUIDE.md`, `TROUBLESHOOTING.md` | Run, deploy, fix |
| `FRONTEND_GUIDE.md`, `BACKEND_GUIDE.md` | How each side works |
| `API_DOCUMENTATION.md` | HTTP API reference |
| `DATABASE_GUIDE.md` | Schema, migrations, seed, backup |
| `FINANCIAL_ANALYTICS.md` | Formulas, periods, fairness rules, response fields |
| `USER_SETTINGS_GUIDE.md` | Profile, theme, language, formats, business preferences, security |
| `INTERNATIONALIZATION_GUIDE.md` | Indonesian/English dictionaries and adding a language |
| `SECURITY_GUIDE.md` | Security operations |
| `VERSIONS_AND_DEPENDENCIES.md` | Exact versions |
| `IMPLEMENTATION_STATUS.md`, `PROJECT_DECISION_LOG.md` | Status and decisions |
| `screenshots/` | PNG screenshots (390 px mobile) |
| `archive/` | Replaced files kept for history: old client, superseded guides |

## Rules

- No empty folders. Folders exist only when they hold files.
- No application code outside `backend/` and `frontend/`.
- Backend and frontend share no source files. The only contract is the `/v1` JSON API and the static files in `frontend/`.
- In production the backend can serve `frontend/` from the same origin (`SERVE_FRONTEND=1`, the default). Set `SERVE_FRONTEND=0` when a reverse proxy or CDN serves `frontend/` itself; the SPA then calls the API on the same origin through that proxy.
- `database/` at the repo root is not used; migrations live with the database code in `backend/src/migrations.js`.
