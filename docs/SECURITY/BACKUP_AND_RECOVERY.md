# BACKUP AND RECOVERY

**Status:** v0.1. Manual steps. No automation is configured yet.

## What to back up

1. SQLite database file: `apps/backend/data/umkm-os.db` (plus `-wal`/`-shm` files if present).
2. `.env` if one exists (contains configuration; never commit it).
3. Current source is in Git; no need to back it up separately.

## Backup procedure

Stop the server or run during a quiet moment so the file is consistent.

```bash
# Linux/macOS (cloud workspace)
ts=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p .backups
tar -czf ".backups/db-$ts.tar.gz" apps/backend/data/umkm-os.db
tar -tzf ".backups/db-$ts.tar.gz" | head   # verify readable
```

PowerShell (user machine, `E:\UMKM-OS`):

```powershell
$ts = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
New-Item -ItemType Directory -Force .backups | Out-Null
Copy-Item apps\backend\data\umkm-os.db ".backups\umkm-os-$ts.db"
Get-Item ".backups\umkm-os-$ts.db" | Select-Object Length
```

Rules: never overwrite an existing backup file; verify size/listing after each backup; keep at least one copy off the machine.

## Restore procedure

1. Stop the server.
2. Keep the current database under a new name (e.g. `umkm-os.broken-<ts>.db`) instead of deleting it.
3. Copy the chosen backup to `apps/backend/data/umkm-os.db`.
4. Start the server. Check `/v1/health`, login, and the dashboard numbers.
5. If the backup is older than the last migrations, `npm run migrate` applies pending migrations on start or via the CLI.

## Schema migrations and rollback

- Migrations are additive and run in a transaction in `openDb`; a failed migration rolls back.
- Before applying a new migration to real data, take a backup.
- There is no down-migration. To roll back, restore the backup taken before the migration.

## Deletion requests (not self-service)

There is no delete-account endpoint. An operator handles a verified deletion request by taking a final backup, then removing the business rows in foreign-key order inside a transaction. Do not run `DROP`/`TRUNCATE` on a shared database. Record the request and the action.

## Gaps

- No scheduled backup, no off-site copy, no restore drill yet.
- When PostgreSQL is introduced, use managed automated backups and point-in-time recovery.
