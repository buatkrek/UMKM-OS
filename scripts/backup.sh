#!/usr/bin/env bash
# Make a timestamped backup of the SQLite database. Never overwrites a backup.
set -euo pipefail
cd "$(dirname "$0")/.."
ts=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p .backups
target=".backups/db-$ts.tar.gz"
if [ -e "$target" ]; then
  echo "Backup $target already exists. Stop." >&2
  exit 1
fi
db="backend/data/umkm-os.db"
if [ ! -f "$db" ]; then
  echo "Database file not found: $db" >&2
  exit 1
fi
tar -czf "$target" "$db"
tar -tzf "$target" >/dev/null
echo "Backup verified: $target"
