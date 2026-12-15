#!/usr/bin/env bash
# Run all automated tests (backend + frontend) and show the real exit status.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
echo "== backend tests =="
(cd "$root/backend" && npm test)
echo "== frontend tests =="
(cd "$root/frontend" && npm test)
