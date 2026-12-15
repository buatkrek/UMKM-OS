#!/usr/bin/env bash
# Start the UMKM OS dev server. Run from anywhere in the repo.
set -euo pipefail
cd "$(dirname "$0")/../apps/backend"
npm run migrate
echo "Starting on http://localhost:${PORT:-3000}"
exec npm start
