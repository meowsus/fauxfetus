#!/usr/bin/env bash
set -euo pipefail

# Shared pre-ship gate (scripts/deploy.sh + scripts/release.sh): quality
# checks, then regenerate the catalog — but only when the audio corpus
# actually drifted from the last generate. The drift check is a cheap
# stat-only manifest compare (freshness manifest in @fauxfetus/data-generator):
# unchanged audio never re-runs the ffmpeg sweep here, fresh checkouts
# (no manifest) and audio changes fall through to a full generate.
# Pipeline map: AGENTS.md → "Pipeline map".

cd "$(dirname "$0")/../.."

pnpm check
pnpm lint
node scripts/lint/disable-gate.mjs
pnpm knip
pnpm data:generate --if-stale
