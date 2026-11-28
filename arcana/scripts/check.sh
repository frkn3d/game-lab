#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/../game"
npm test
npm run typecheck
npm run build
npm run e2e
