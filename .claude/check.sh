#!/usr/bin/env bash
# Fast checks for the Metele V12 app (metele/). E2E: `npm run test:e2e` in metele/.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/metele"
npx tsc -b
npx biome lint --error-on-warnings .
npx vitest run --reporter=dot
node --test 'tools/backup-fixtures/*.test.mjs' >/dev/null
echo "check OK"
