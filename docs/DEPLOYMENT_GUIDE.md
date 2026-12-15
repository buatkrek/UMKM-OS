# DEPLOYMENT GUIDE

**Status:** v0.2. No hosting, domain, or production environment is configured. This guide separates what works today from what still needs accounts. Replaces `docs/DEPLOYMENT.md` (archived).

## Architecture for deployment

- One Node.js process serves the JSON API (`/v1`) and, by default, the static frontend (`frontend/`) from the same origin. No build step for either side.
- One SQLite file (`backend/data/umkm-os.db` by default). Only one app instance may write to that file.
- No npm dependencies: nothing to `npm install` in `backend/` or `frontend/`.

## Development (works now)

```bash
cd backend
npm run migrate     # create/upgrade the SQLite file
npm run seed        # optional demo data (empty DB only): 081234567890 / PIN 1234
npm start           # http://localhost:3000 (API + frontend)
```

- Separate frontend dev server (optional): `cd frontend && npm start` on port 5173 with `API_ORIGIN=http://127.0.0.1:3000` (proxies `/v1`).
- From the repo root: `bash scripts/dev.sh` (migrate + start backend), `bash scripts/test.sh` (backend + frontend tests), `bash scripts/backup.sh` (timestamped DB backup into `.backups/`).

Environment variables (see `.env.example`; the app does not load `.env` itself, export them in the process):

| Variable | Default | Used by | Notes |
|---|---|---|---|
| `PORT` | 3000 | backend | HTTP port |
| `HOST` | 0.0.0.0 | backend | Bind address |
| `DB_PATH` | `backend/data/umkm-os.db` | backend | SQLite file path |
| `FRONTEND_DIR` | `<repo>/frontend` | backend | Static folder |
| `SERVE_FRONTEND` | `1` | backend | `0` when a reverse proxy serves the frontend |
| `SESSION_TTL_HOURS` | 720 | backend | Session lifetime (30 days) |
| `MAX_BODY_BYTES` | 102400 | backend | JSON request limit |
| `FRONTEND_PORT` | 5173 | frontend `serve.js` | Standalone dev server port |
| `FRONTEND_HOST` | 0.0.0.0 | frontend `serve.js` | Bind address |
| `API_ORIGIN` | http://127.0.0.1:3000 | frontend `serve.js` | API target for `/v1` proxy |

## Single-origin production layout (target, NOT configured)

1. Linux host or container platform with Node.js 24 (minimum 22.5 for `node:sqlite`) and a domain name.
2. Reverse proxy (Caddy or Nginx) with TLS in front of the backend. Example Caddy file (not tested here):

```
umkm.example.id {
  reverse_proxy 127.0.0.1:3000
}
```

3. Environment: `HOST=127.0.0.1`, `PORT=3000`, `DB_PATH=/var/lib/umkm-os/umkm-os.db` (directory owned by the app user, mode 700, file 600), `SERVE_FRONTEND=1`, optional `SESSION_TTL_HOURS`.
4. Process supervision (systemd unit example, not tested here):

```ini
[Service]
User=umkm
WorkingDirectory=/opt/umkm-os/backend
ExecStart=/usr/bin/node src/index.js
Environment=HOST=127.0.0.1 PORT=3000 DB_PATH=/var/lib/umkm-os/umkm-os.db SERVE_FRONTEND=1
Restart=on-failure
```

5. Scheduled backup of the database file to a second location; test a restore periodically.
6. Health check on `GET /v1/health` (or `/healthz` when exposed by the platform) and log collection for stderr.
7. Before relying on rate limits behind a proxy: add trusted-proxy client IP handling (currently keyed on socket IP).
8. CSP headers use `frame-ancestors 'none'` and `X-Frame-Options: DENY`; the app is meant to be opened directly, not embedded in an iframe.

### Separate frontend deployment (optional)

The frontend is static files (`frontend/index.html`, `styles.css`, `src/`, `manifest.webmanifest`). To serve it from a CDN or a different static host:

1. Start the backend with `SERVE_FRONTEND=0`.
2. Publish `frontend/` on the static host and add a same-origin reverse-proxy rule for `/v1/*` to the backend (the SPA calls `/v1` relative to its own origin and the CSP allows `connect-src 'self'` only).
3. No build step is required; keep the directory layout (`/src/main.js` is loaded directly as an ES module).

## Deploy update steps

1. Back up the database (`bash scripts/backup.sh` or `cp` to a timestamped file).
2. Pull the branch and review `git log`.
3. Run tests: `cd backend && npm test` and `cd frontend && npm test` (no install step).
4. Restart the process. On start, pending migrations run in a transaction; `npm run migrate` can also be run explicitly.
5. Check `/v1/health` and sign in; verify the theme/language switch and Analytics tab.

### Rollback

- Code: check out the previous commit and restart.
- Database: there is no down-migration. Stop the server, keep the current file under a new name, restore the backup taken in step 1, restart.

## Database deployment

- v0.2: single SQLite file, single process. Only one app instance may write to the file.
- Scale-out (multiple instances) requires PostgreSQL plus the sync phase — not built.
- Never commit `*.db`; `.gitignore` excludes it.

## Mobile / Android release (NOT configured)

No Flutter app exists yet. The web client is mobile-first and can be opened in a mobile browser. When a native app is built: signing keystore outside Git, passwords in CI secrets, `key.properties` ignored, release build tested on a low-end device. See blueprint `docs/07-technical-architecture.md`.

## Cloud preview (this workspace)

- The backend serves `frontend/` so a single port (3000) exposes the whole app.
- Preview hostnames/routing are provided by the hosting platform; the app itself has no platform-specific code.
- With the backend running on port 3000, the chat preview is opened with the dev-server panel (or `cloud_show_dev_server(3000)`).

## External accounts still required (none configured)

| Service | Needed for | Status |
|---|---|---|
| Cloud host + domain + TLS | Public access | Not set up |
| SMS/WhatsApp OTP provider | Phone verification | Not chosen |
| OCR provider | Receipt scan | Not chosen |
| Speech-to-text provider | Voice entry | Not chosen |
| LLM provider | Worded insights/Copilot | Not chosen |
| QRIS payment gateway (licensed) | Live payments | Not chosen |
| Payment gateway for subscriptions | Paid plans | Not chosen |
| Object storage + email provider | Avatar photo upload, email verification | Not chosen |

Never hardcode credentials. Put them in environment variables or the platform's secret store.

## Known deployment limits

- SQLite is not encrypted at rest; file permissions are the protection.
- No automated backup, monitoring, or CI pipeline yet.
- HTTPS is not configured in this workspace.
- `git push` / PR creation needs credentials; see the session report for the exact blocker when applicable.
