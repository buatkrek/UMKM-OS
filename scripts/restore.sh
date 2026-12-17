#!/usr/bin/env bash
# Restore the SQLite database from a verified backup archive.
# Operator/server access only (file system + shell). There is no API for restore, so an ordinary
# user can never restore a backup of another business. Stop the backend before restoring.
#
# Usage:
#   scripts/restore.sh <backup.tar.gz>     restore a specific verified backup
#   scripts/restore.sh --latest            restore the newest backup in BACKUP_DIR
# Safety:
#   - The archive is extracted to a temp folder and checked (integrity + schema) before anything changes.
#   - The current database is backed up first (pre-restore-*.tar.gz in BACKUP_DIR).
#   - Confirmation is required: interactive prompt, or CONFIRM_RESTORE=yes for scripted use.
# Environment:
#   DB_PATH     target database file (default: backend/data/umkm-os.db)
#   BACKUP_DIR  backup folder for --latest and the pre-restore safety copy (default: .backups)
set -euo pipefail
cd "$(dirname "$0")/.."

db="${DB_PATH:-backend/data/umkm-os.db}"
backup_dir="${BACKUP_DIR:-.backups}"
arg="${1:-}"

if [ -z "$arg" ]; then
  echo "Usage: scripts/restore.sh <backup.tar.gz> | --latest" >&2
  exit 2
fi
if [ "$arg" = "--latest" ]; then
  archive=$(ls -1t "$backup_dir"/db-*.tar.gz 2>/dev/null | grep -v 'pre-restore' | head -n 1 || true)
  if [ -z "$archive" ]; then
    echo "No backups found in $backup_dir" >&2
    exit 1
  fi
else
  archive="$arg"
fi
if [ ! -f "$archive" ]; then
  echo "Backup archive not found: $archive" >&2
  exit 1
fi

# 1) Validate archive and the database inside it before touching anything.
if ! tar -tzf "$archive" >/dev/null 2>&1; then
  echo "Invalid backup archive (cannot list): $archive" >&2
  exit 1
fi
tmp=$(mktemp -d)
cleanup() { rm -rf "$tmp"; }
trap cleanup EXIT
tar -xzf "$archive" -C "$tmp"
extracted="$tmp/backend/data/umkm-os.db"
if [ ! -f "$extracted" ]; then
  echo "Invalid backup archive (database file missing): $archive" >&2
  exit 1
fi
echo "Checking backup archive..."
node scripts/db-check.mjs "$extracted"

# 2) Checksum check when a .sha256 file exists next to the archive.
if [ -f "$archive.sha256" ]; then
  expected=$(cut -d' ' -f1 "$archive.sha256")
  if command -v sha256sum >/dev/null 2>&1; then
    actual=$(sha256sum "$archive" | cut -d' ' -f1)
  else
    actual=$(shasum -a 256 "$archive" | cut -d' ' -f1)
  fi
  if [ "$expected" != "$actual" ]; then
    echo "Checksum mismatch for $archive. Restore cancelled." >&2
    exit 1
  fi
  echo "Checksum OK."
fi

# 3) Confirmation.
echo "This will REPLACE the database at: $db"
echo "with the backup: $archive"
if [ "${CONFIRM_RESTORE:-}" != "yes" ]; then
  if [ -t 0 ]; then
    printf 'Type RESTORE to continue: '
    read -r answer
    if [ "$answer" != "RESTORE" ]; then
      echo "Restore cancelled." >&2
      exit 1
    fi
  else
    echo "Confirmation required. Re-run with CONFIRM_RESTORE=yes (or run interactively)." >&2
    exit 1
  fi
fi

# 4) Safety backup of the current database (never overwritten, never deleted).
mkdir -p "$backup_dir"
if [ -f "$db" ]; then
  ts=$(date -u +%Y%m%dT%H%M%SZ)
  safety="$backup_dir/pre-restore-$ts.tar.gz"
  if [ -e "$safety" ]; then
    echo "Safety backup $safety already exists. Stop." >&2
    exit 1
  fi
  if node scripts/db-check.mjs "$db" >/dev/null 2>&1; then
    if [ "$db" = "backend/data/umkm-os.db" ]; then
      tar -czf "$safety" "$db"
    else
      mkdir -p "$tmp/safety/backend/data"
      cp "$db" "$tmp/safety/backend/data/umkm-os.db"
      tar -czf "$safety" -C "$tmp/safety" backend/data/umkm-os.db
    fi
    printf '%s pre-restore %s source=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$safety" "$db" >> "$backup_dir/history.log"
    echo "Safety backup of current database: $safety"
  else
    echo "WARNING: current database failed the integrity check; a safety copy was kept as-is." >&2
    bad="$backup_dir/pre-restore-$ts.corrupt.db"
    cp "$db" "$bad"
    printf '%s pre-restore-invalid %s source=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$bad" "$db" >> "$backup_dir/history.log"
  fi
fi

# 5) Atomic replace: copy next to the target, then rename.
mkdir -p "$(dirname "$db")"
staging="$db.restore-$$"
cp "$extracted" "$staging"
mv -f "$staging" "$db"

# 6) Verify the restored database.
node scripts/db-check.mjs "$db"
printf '%s restore %s target=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$archive" "$db" >> "$backup_dir/history.log"
echo "Restore complete: $db"
echo "Start the backend again to use the restored data."
