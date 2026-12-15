#!/usr/bin/env bash
# Start the UMKM OS dev backend (API + frontend static files). Run from anywhere in the repo.
set -euo pipefail
cd "$(dirname "$0")/../backend"
npm run migrate
echo "Starting on http://localhost:${PORT:-3000}"
exec npm start
