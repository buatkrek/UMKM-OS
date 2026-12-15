# DEPLOYMENT

**Status:** v0.1. No hosting, domain, or production environment is configured. This guide separates what exists from what still needs accounts.

## Development (works now)

```bash
cd apps/backend
npm run migrate
npm run seed        # optional
npm start           # http://localhost:3000
```

Or `bash scripts/dev.sh` from the repo root, and `bash scripts/test.sh` for tests.

## Staging / production (NOT configured)

Needed before going live:

1. A Linux host or container platform with Node.js 24 (or 22.5+), and a domain name.
2. A reverse proxy (Caddy or Nginx) with TLS. Example Caddy file (not tested here):

```
umkm.example.id {
  reverse_proxy 127.0.0.1:3000
}
```

3. Environment: `HOST=127.0.0.1`, `PORT=3000`, `DB_PATH=/var/lib/umkm-os/umkm-os.db` (directory owned by the app user, mode 700, file 600).
4. Process supervision (systemd unit or container restart policy), for example:

```ini
[Service]
User=umkm
WorkingDirectory=/opt/umkm-os/apps/backend
ExecStart=/usr/bin/node src/index.js
Environment=HOST=127.0.0.1 PORT=3000 DB_PATH=/var/lib/umkm-os/umkm-os.db
Restart=on-failure
```

5. Scheduled backup of the database file to a second location; test a restore.
6. Health check on `GET /v1/health` and log collection for stderr.
7. Before relying on rate limits behind a proxy: add trusted-proxy client IP handling.

### Deploy update steps

1. Back up the database.
2. Pull the branch and review `git log`.
3. `npm test` (no install step; there are no dependencies).
4. Restart the process. On start, pending migrations run in a transaction.
5. Check `/v1/health` and sign in.

### Rollback

- Code: check out the previous commit and restart.
- Database: there is no down-migration. Restore the backup taken in step 1.

## Database deployment

- v0.1: single SQLite file, single process. Only one app instance may write to the file.
- Scale-out (multiple instances) requires PostgreSQL plus the sync phase — not built.

## Android release build (NOT configured)

No Flutter app exists yet. When it does: signing keystore must live outside Git, signing passwords in CI secrets, `key.properties` ignored, release build tested on a low-end device. See blueprint `docs/07-technical-architecture.md`.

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

Never hardcode credentials. Put them in environment variables or the platform's secret store.
