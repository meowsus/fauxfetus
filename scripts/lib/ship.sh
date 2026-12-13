#!/usr/bin/env bash
set -euo pipefail

# Shared ship stage (scripts/deploy.sh + scripts/release.sh): build, prune
# deploy-only artifacts out of the frozen build, sync to the server.
# preflight.sh has already run by the time this does, so everything here
# operates on verified state. Pipeline map: AGENTS.md → "Pipeline map".

cd "$(dirname "$0")/../.."

pnpm build

# audio/_DAMAGED/ is the local-only forensic archive of healed-audio
# originals (see static/audio/_DAMAGED/README.md); SvelteKit copies it
# into build/, so pruning here keeps it off the live site.
rm -rf build/audio/_DAMAGED

# The freshness manifest and the loudness cache are CLI-only sidecars
# (Freshness + Loudness in @fauxfetus/data-generator); prune them from the
# build the same way.
rm -f build/data/.audio-manifest.json
rm -f build/data/.loudness-cache.json

# '/dl/' exclusion shields the server-side sidecar + its generated zip
# cache from --delete (see server/README.md).
rsync -avzh --delete --exclude '/dl/' build/ meowsus@fauxfetus.net:fauxfetus.net/

# The dl/ sidecar (see server/README.md): idempotent, never touches the
# generated zip cache. dl/cache/ exists only on the server (one-time
# bootstrap; rsynced cache/.htaccess is handled there).
rsync -rv --chmod=D755,F644 --exclude 'cache/' server/dl/ meowsus@fauxfetus.net:fauxfetus.net/dl/
