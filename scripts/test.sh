#!/usr/bin/env bash
# Run all automated tests and show the real exit status.
set -euo pipefail
cd "$(dirname "$0")/../apps/backend"
npm test
