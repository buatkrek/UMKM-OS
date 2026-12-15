# SECURE CONFIGURATION

**Status:** v0.1. Applies to local dev now and to production later.

## Environment variables

| Variable | Default | Purpose | Production guidance |
|---|---|---|---|
| `PORT` | 3000 | HTTP port | Behind a reverse proxy; bind to localhost if the proxy is on the same host (`HOST=127.0.0.1`) |
| `HOST` | 0.0.0.0 | Listen address | `127.0.0.1` when a proxy is in front |
| `DB_PATH` | `apps/backend/data/umkm-os.db` | SQLite file | Path outside the web root; directory readable only by the app user (e.g. `chmod 700`) |
| `PUBLIC_DIR` | `apps/backend/public` | Static files | Default |

`.env.example` lists these with placeholders. `.env` is ignored by Git. No real secret is required by v0.1.

## Local development

```bash
cd apps/backend
npm run migrate
npm run seed      # optional sample data; refuses to run on a non-empty database
npm start         # http://localhost:3000
```

## Production requirements (not yet done)

1. **HTTPS only.** Terminate TLS at a reverse proxy (Caddy, Nginx) or a platform. Redirect HTTP to HTTPS. Send HSTS.
2. **Reverse proxy headers.** Set `X-Forwarded-For` carefully and make the app trust only the proxy. Today rate limits use the socket IP.
3. **File permissions.** `umkm-os.db`: owner read/write only (600), directory 700. Run the process as a non-root user.
4. **Backups.** Copy the DB on a schedule; keep copies off the host (see BACKUP_AND_RECOVERY.md).
5. **Firewall.** Expose only 443 (and 80 for redirect).
6. **Process supervision.** systemd or a container restart policy.
7. **Logs.** stdout/stderr collected; no PIN, token, or full request body in logs (currently the app does not log bodies or tokens).
8. **Secrets.** If an OTP, LLM, OCR, or payment provider is added, put keys in environment variables or a secret manager. Never in Git. `.env` stays ignored.
9. **If a secret leaks into Git history:** rotate the credential first, then plan repository cleanup with approval. Do not rewrite history unasked.

## Android signing (future)

Keystore file outside the repo, passwords in CI secrets. Never commit `key.properties` or `*.jks`.
