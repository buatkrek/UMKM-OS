# GETTING STARTED

**Applies to:** v0.2 (Node.js backend in `backend/`, browser frontend in `frontend/`). Commands below were run on the build machine unless marked "not run".

## 1. Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 24.x (minimum 22.5 for `node:sqlite`) | `node --version` |
| npm | comes with Node | `npm --version` |
| Git | any | `git --version` |

No database server, no Docker, no Flutter needed. There are no npm packages to install in `backend/` or `frontend/`.

Install Node.js:

- Windows: download the LTS installer from nodejs.org, or `winget install OpenJS.NodeJS.LTS` in PowerShell.
- macOS: `brew install node`
- Linux: use your distro packages or nvm.

Verified on the build machine: Node v24.22.1, npm 11.19.1, SQLite 3.53.4.

## 2. Get the code

```bash
git clone https://github.com/buatkrek/UMKM-OS.git
cd UMKM-OS
git switch development/umkm-os-build
```

Windows local folder used by the owner: `E:\UMKM-OS`. In PowerShell: `cd E:\UMKM-OS`. Check the folder first; do not delete or reclone over existing work.

## 3. Configure

Optional. Defaults work for local use:

```bash
cp .env.example .env
```

The server reads variables from the process environment (it does not load `.env` by itself; export the values or set them in your shell):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | 3000 | Backend HTTP port |
| `HOST` | 0.0.0.0 | Bind address |
| `DB_PATH` | `backend/data/umkm-os.db` | SQLite file |
| `FRONTEND_DIR` | `<repo>/frontend` | Static folder served by the backend |
| `SERVE_FRONTEND` | `1` (`0` disables) | Serve the frontend from the backend |
| `SESSION_TTL_HOURS` | 720 | Session lifetime |
| `MAX_BODY_BYTES` | 102400 | JSON body limit |

PowerShell example:

```powershell
$env:PORT = "3000"
```

## 4. Initialize the database

From `backend/`:

```bash
cd backend
npm run migrate
```

This creates `backend/data/umkm-os.db` and applies pending migrations (v1 initial schema, v2 profile/settings/analytics). It is safe to run on an existing database: pending migrations only.

Sample data (optional, development only; refuses to run if users exist):

```bash
npm run seed
```

Demo login: phone `081234567890`, PIN `1234`. The sample business is "Warung Bu Sari".

## 5. Run the app

```bash
cd backend
npm start
```

Open http://localhost:3000. The backend serves the API under `/v1` (try http://localhost:3000/v1/health) and the frontend from `frontend/`.

Auto-restart on file change: `npm run dev`.

### Optional: run the frontend dev server separately

```bash
cd frontend
npm start          # http://localhost:5173, proxies /v1 to http://127.0.0.1:3000
```

Environment: `FRONTEND_PORT` (5173), `FRONTEND_HOST` (0.0.0.0), `API_ORIGIN` (`http://127.0.0.1:3000`). Start the backend first.

### Try the new features

1. Sign in as `081234567890` / `1234`.
2. Tap the avatar (top right) → **Tampilan** → choose **Gelap** (dark) or **Ikuti sistem** (system). Theme changes instantly.
3. → **Bahasa** → choose **English**. Text changes instantly; money stays IDR.
4. Reload the page: theme and language persist for the account.
5. Open **Laporan** (Reports) → **Analitik** (Analytics), choose a period (e.g. Bulanan), compare with the previous period, and change the period chips.
6. Avatar → **Profil saya** to edit name/email/avatar; **Keamanan** to view sessions and change PIN.

## 6. Run tests

```bash
cd backend && npm test       # expect 33 tests, 33 pass (2026-12-15, session 4)
cd frontend && npm test      # expect 4 tests, 4 pass (i18n checks)
```

Backend tests use in-memory SQLite and an ephemeral HTTP port. Frontend tests validate translation dictionaries and insight code coverage.

From the repo root: `bash scripts/test.sh` runs both.

## 7. Build

There is no build step. The server runs the source directly and serves `frontend/` as static files.

## 8. Environment setup notes

- Linux/macOS: export variables inline: `PORT=3000 npm start`.
- Windows PowerShell: `$env:PORT="3000"; npm start`.
- Android device / emulator: not part of this version (no Flutter app yet). The web app is usable in a mobile browser.

## 9. Where to go next

- [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md)
- [FRONTEND_GUIDE.md](FRONTEND_GUIDE.md)
- [BACKEND_GUIDE.md](BACKEND_GUIDE.md)
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md)
- [FINANCIAL_ANALYTICS.md](FINANCIAL_ANALYTICS.md)
- [USER_SETTINGS_GUIDE.md](USER_SETTINGS_GUIDE.md)
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
- [SECURITY/FILE_SAFETY_POLICY.md](SECURITY/FILE_SAFETY_POLICY.md)
