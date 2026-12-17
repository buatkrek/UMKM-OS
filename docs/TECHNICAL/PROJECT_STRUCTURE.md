# PROJECT STRUCTURE

**Current for v0.2.1** (session 5, 2026-12-17). The full guide with conventions is [../PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md); this page is the quick map.

```
umkm-os/
├── backend/                        API + static server (zero npm dependencies)
│   ├── package.json                scripts: start, dev, test, migrate, seed
│   ├── data/                       SQLite file at runtime (umkm-os.db, untracked)
│   ├── tests/                      api, hpp, analytics, settings, operations (+ helpers.js)
│   └── src/
│       ├── index.js, server.js     process entry; buildApp + startServer
│       ├── http.js                 router, auth, rate limits, static, errors
│       ├── config/index.js         env + defaults (PORT, DB_PATH, FRONTEND_DIR, ...)
│       ├── db.js, migrations.js    openDb, tx(), audit(); migrations v1 + v2
│       ├── migrate.js, seed.js     CLI tools
│       ├── errors.js, services.js  AppError helpers; business/outlet/date/closed-day helpers
│       ├── middleware/             security headers, auth, rateLimit, staticFiles
│       ├── controllers/            analyticsController, settingsController
│       ├── modules/                auth, catalog, sales, expenses, inventory, closing, reports (routes), insights
│       ├── services/               periods, analyticsService, analyticsInsights, reportService, settingsService
│       ├── repositories/           analyticsRepository, settingsRepository
│       └── lib/                    crypto, dates, hpp, money, stock, validate
├── frontend/                       SPA: ES modules, no build step, no dependencies
│   ├── index.html, styles.css      shell markup; design-system tokens + components
│   ├── manifest.webmanifest        PWA manifest (original icons)
│   ├── assets/                     logo-mark.svg, app-icon.svg, icon-192/512.png, apple-touch-icon.png, empty-ledger.svg
│   ├── serve.js, package.json      optional dev server with /v1 proxy
│   ├── tests/i18n.test.js          key parity, used keys, insight translations
│   └── src/
│       ├── main.js, state.js, shell.js, navigation.js
│       ├── pages/                  auth, onboarding, home, catat, produk, laporan, analytics, usaha, settings
│       ├── components/             icons.js (inline SVG family), ui.js (helpers, insight cards)
│       ├── services/               api.js, session.js, preferences.js
│       └── i18n/                   id.js, en.js, index.js
├── docs/
│   ├── DEVELOPMENT/                FEATURE_AUDIT, IMPLEMENTATION_STATUS, DEVELOPMENT_LOG, DECISION_LOG, KNOWN_ISSUES
│   ├── TECHNICAL/                  DESIGN_SYSTEM, PROJECT_STRUCTURE (this file), FRONTEND_GUIDE, BACKEND_GUIDE + v0.1 design notes
│   ├── FEATURES/                   USER_SETTINGS_GUIDE
│   ├── SECURITY/                   SECURITY_GUIDE + threat model, privacy, backup, file safety, checklist
│   ├── PRODUCT/, phase-1/          product blueprint and research kit (kept)
│   ├── screenshots/                app screenshots; audit/before and audit/after
│   ├── archive/                    superseded v0.1 files (kept for history)
│   └── *.md                        root delivery guides (README, GETTING_STARTED, API_DOCUMENTATION, ...)
├── scripts/                        dev.sh, test.sh, backup.sh, restore.sh, db-check.mjs, make-icons.py
├── tests/                          root-level smoke script (kept)
├── CHANGELOG.md, CONTRIBUTING.md, LICENSE, README.md, .env.example
```

## Rules

- No empty directories. Folders exist only when they hold files.
- Backend serves `frontend/` on the same origin by default (`SERVE_FRONTEND=0` to disable; `FRONTEND_DIR` overrides the path). No CORS layer is needed.
- Frontend has no build step and no npm dependencies. Icons and charts are inline SVG / CSS.
- Database migrations are append-only (`migrations.js`); backups are taken before risky changes (`scripts/backup.sh`).
- New screens belong in `frontend/src/pages/` and are routed in `main.js`; new strings go into both `i18n/id.js` and `i18n/en.js`.
- Replaced files are archived under `docs/archive/` rather than deleted.
