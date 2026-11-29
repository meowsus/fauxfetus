#!/usr/bin/env bash
set -euo pipefail

# Test-in-production ship: verify the tree + data, build, sync to the
# server. No git state is touched here — that is release.sh's territory.
# Pipeline map: AGENTS.md → "Pipeline map".

SCRIPTS_DIR="$(cd "$(dirname "$0")" && pwd)"

"$SCRIPTS_DIR/lib/preflight.sh"
"$SCRIPTS_DIR/lib/ship.sh"
