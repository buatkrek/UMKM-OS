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

## Backup and restore scripts (v0.3.0)

Operator/server-shell only. There is **no HTTP restore endpoint**, so an ordinary user cannot restore a backup belonging to another business. Restrict shell access to trusted operators.

### Backup — `scripts/backup.sh`

```bash
scripts/backup.sh                                  # backend/data/umkm-os.db -> .backups/
DB_PATH=/srv/umkm/umkm-os.db BACKUP_DIR=/srv/backups scripts/backup.sh
```

1. Runs `scripts/db-check.mjs` on the live DB (read-only open, `PRAGMA integrity_check`, required tables, schema version).
2. Writes `BACKUP_DIR/db-<UTC timestamp>.tar.gz` containing `backend/data/umkm-os.db`. Refuses if the target file already exists; never deletes old backups.
3. Verifies the archive: lists it, extracts it to a temp folder, runs the DB check on the extracted file. On failure the broken archive is removed and the script exits non-zero.
4. Writes `<archive>.sha256` and appends `timestamp backup path size sha256` to `BACKUP_DIR/history.log`.

### Restore — `scripts/restore.sh`

```bash
scripts/restore.sh .backups/db-20261217T144544Z.tar.gz
scripts/restore.sh --latest
CONFIRM_RESTORE=yes DB_PATH=/srv/umkm/umkm-os.db scripts/restore.sh --latest   # non-interactive
```

1. Validates the archive (tar listing, extraction to temp, DB check on the extracted file) and checks the `.sha256` when present.
2. Requires confirmation: interactive `Type RESTORE`, or `CONFIRM_RESTORE=yes`; otherwise exits 1 without changes.
3. Safety backup of the current database first: `BACKUP_DIR/pre-restore-<ts>.tar.gz` (or `pre-restore-<ts>.corrupt.db` when the current DB fails the integrity check). Never overwritten.
4. Replaces the database atomically (copy beside the target, then `mv -f`), re-runs the DB check, appends `restore` to `history.log`.
5. Stop the backend before restoring and start it again after.

### Validation helper

`node scripts/db-check.mjs <path>` prints schema version, table count, and row counts, and exits non-zero when the file is missing, too small, fails `integrity_check`, or lacks required tables. It is used by both scripts and can check any backup copy.

### Access rules

- Full-database archives contain every business. Store them outside the web root with directory permissions 700 and file permissions 600; do not commit them (`.backups/` is ignored).
- Only operators with server shell access can run backup/restore. Business owners use CSV export and the Analytics Excel export for their own data, which are scoped to their session's business.
- Tested with a copy of the development database in a temp directory: backup, checksum, refusal without confirmation, confirmed restore with safety backup and history lines. No scheduled/off-site backup job exists yet.

## Gaps

- No scheduled backup, no off-site copy, no restore drill yet (scripts exist for manual runs since v0.3.0).
- When PostgreSQL is introduced, use managed automated backups and point-in-time recovery.
