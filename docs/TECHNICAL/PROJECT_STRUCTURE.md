# PROJECT STRUCTURE

> **Superseded (v0.2):** this file describes the v0.1 monolith layout. Current structure is documented in [../PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md): top-level `backend/` and `frontend/`.

```
umkm-os/
├── README.md                  project overview and quick start
├── CHANGELOG.md               version history
├── CONTRIBUTING.md            workflow and conventions
├── LICENSE                    MIT (existing, © 2026 buatkrek)
├── .env.example               placeholders only
├── .gitignore                 ignores .backups/, .env, node_modules, *.db
├── .backups/                  local timestamped backups (not in Git)
├── apps/
│   └── backend/
│       ├── package.json       scripts: start, dev, test, migrate, seed (no dependencies)
│       ├── src/
│       │   ├── index.js       process entry
│       │   ├── server.js      buildApp + startServer
│       │   ├── http.js        router, auth, rate limits, static, security headers
│       │   ├── db.js          openDb, tx(), audit()
│       │   ├── migrations.js  append-only schema
│       │   ├── services.js    business/outlet/date/closed-day helpers
│       │   ├── migrate.js     CLI: apply + list migrations
│       │   ├── seed.js        CLI: development sample data (empty DB only)
│       │   ├── errors.js      AppError + helpers
│       │   ├── lib/           hpp, money, dates, crypto, stock, validate
│       │   └── modules/       auth, catalog, sales, expenses, inventory, closing, reports, insights
│       ├── tests/             helpers.js, hpp.test.js, api.test.js
│       ├── public/            index.html, app.js, styles.css, manifest.webmanifest
│       └── data/              SQLite file at runtime (ignored)
├── docs/
│   ├── 01-… to 11-…           original blueprint (kept)
│   ├── phase-1/               Phase 1 research kit
│   ├── PRODUCT/               vision, discovery, personas, UVP, competitors, priorities, decisions, roadmap, risks, model, journeys
│   ├── TECHNICAL/             stack, architecture, database, API, structure, decisions, dependencies, versions
│   ├── SECURITY/              file safety, overview, threat model, config, privacy, incident, backup, checklist
│   ├── README.md              blueprint index
│   ├── IMPLEMENTATION_STATUS.md
│   ├── PROJECT_DECISION_LOG.md
│   └── GETTING_STARTED.md, CODEBASE_GUIDE.md, VERSIONS_AND_DEPENDENCIES.md,
│       DATABASE_GUIDE.md, API_GUIDE.md, SECURITY_GUIDE.md, TROUBLESHOOTING.md, DEPLOYMENT.md
└── scripts/                   dev.sh, test.sh, backup.sh
```

## Rules

- No empty directories. Folders exist only when they hold files.
- No application code outside `apps/backend`. Each future client gets its own folder under `apps/` (planned: `apps/mobile` for Flutter).
- `database/` is not used; migrations live with the database code.
