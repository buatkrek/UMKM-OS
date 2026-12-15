#!/usr/bin/env bash
# Make a timestamped backup of the SQLite database and docs. Never overwrites a backup.
set -euo pipefail
cd "$(dirname "$0")/.."
ts=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p .backups
target=".backups/db-$ts.tar.gz"
if [ -e "$target" ]; then
  echo "Backup $target already exists. Stop." >&2
  exit 1
fi
files="apps/backend/data/umkm-os.db"
if [ ! -f "$files" ]; then
  echo "Database file not found: $files" >&2
  exit 1
fi
tar -czf "$target" "$files"
tar -tzf "$target" >/dev/null
echo "Backup verified: $target"
