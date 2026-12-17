#!/usr/bin/env bash
# Make a verified, timestamped backup of the SQLite database. Never overwrites or deletes a backup.
# Operator/server access only: this is a file-level backup of the whole database, not a per-user action.
#
# Usage:
#   scripts/backup.sh
# Environment:
#   DB_PATH     database file (default: backend/data/umkm-os.db)
#   BACKUP_DIR  backup folder (default: .backups)
# Output:
#   <BACKUP_DIR>/db-<UTC timestamp>.tar.gz        archive with the database (same relative path)
#   <BACKUP_DIR>/db-<UTC timestamp>.tar.gz.sha256 checksum
#   <BACKUP_DIR>/history.log                      append-only backup history
set -euo pipefail
cd "$(dirname "$0")/.."

db="${DB_PATH:-backend/data/umkm-os.db}"
backup_dir="${BACKUP_DIR:-.backups}"
ts=$(date -u +%Y%m%dT%H%M%SZ)
target="$backup_dir/db-$ts.tar.gz"

if [ ! -f "$db" ]; then
  echo "Database file not found: $db" >&2
  exit 1
fi
if [ -e "$target" ]; then
  echo "Backup $target already exists. Stop." >&2
  exit 1
fi
mkdir -p "$backup_dir"

# 1) Validate the live database before archiving it.
node scripts/db-check.mjs "$db" >/dev/null

# 2) Archive the database file (keep its path inside the archive).
archive_path="$db"
if [ "$db" = "backend/data/umkm-os.db" ]; then
  tar -czf "$target" "$db"
else
  # Custom DB_PATH: store it under a fixed name inside the archive.
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  mkdir -p "$tmp/backend/data"
  cp "$db" "$tmp/backend/data/umkm-os.db"
  tar -czf "$target" -C "$tmp" backend/data/umkm-os.db
fi

# 3) Verify the archive can be listed, extracted, and opened as a valid UMKM OS database.
if ! tar -tzf "$target" >/dev/null 2>&1; then
  echo "Archive verification failed (cannot list): $target" >&2
  rm -f "$target"
  exit 1
fi
verify_dir=$(mktemp -d)
trap 'rm -rf "$verify_dir"' EXIT
tar -xzf "$target" -C "$verify_dir"
extracted="$verify_dir/backend/data/umkm-os.db"
if [ ! -f "$extracted" ]; then
  echo "Archive verification failed (database file missing inside archive): $target" >&2
  rm -f "$target"
  exit 1
fi
if ! node scripts/db-check.mjs "$extracted" >/dev/null; then
  echo "Archive verification failed (database check): $target" >&2
  rm -f "$target"
  exit 1
fi

# 4) Checksum + append to history (no existing line is changed).
if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "$target" > "$target.sha256"
else
  shasum -a 256 "$target" > "$target.sha256"
fi
size=$(wc -c < "$target" | tr -d ' ')
printf '%s backup %s size=%s sha256=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$target" "$size" "$(cut -d' ' -f1 "$target.sha256")" >> "$backup_dir/history.log"

echo "Backup verified: $target"
echo "Checksum file: $target.sha256"
