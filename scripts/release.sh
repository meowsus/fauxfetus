#!/usr/bin/env bash
set -euo pipefail

# Official release: gates → preflight → version/commit/tag/push → ship.
# Usage:
#   ./scripts/release.sh patch
#   ./scripts/release.sh minor
#   ./scripts/release.sh major
#
# Everything fallible (checks, lint, data validation) runs in preflight
# BEFORE any version/commit/tag exists — a failed preflight leaves no
# git state behind, unlike the old release.sh which checked and built
# only after the tag had been pushed. Pipeline map: AGENTS.md →
# "Pipeline map".
SCRIPTS_DIR="$(cd "$(dirname "$0")" && pwd)"

usage() {
	echo "Usage: $0 <patch|minor|major>"
	exit 1
}

# Ensure version bump type was provided
if [ $# -ne 1 ]; then
	echo "❌ Missing argument."
	usage
fi

# Validate the argument
if [[ ! "$1" =~ ^(patch|minor|major)$ ]]; then
	echo "❌ Invalid release type: '$1'"
	echo "Valid options: patch, minor, major"
	usage
fi
BUMP=$1

# Ensure clean working tree except CHANGELOG.md
if ! git diff --quiet -- . ':!CHANGELOG.md' || ! git diff --cached --quiet -- . ':!CHANGELOG.md'; then
	echo "❌ Commit or stash your changes before releasing (except CHANGELOG.md)."
	exit 1
fi

# Ensure CHANGELOG.md has modifications
if git diff --quiet -- CHANGELOG.md && git diff --cached --quiet -- CHANGELOG.md; then
	echo "❌ CHANGELOG.md has not been updated. Please update it before releasing."
	exit 1
fi

echo "✓ CHANGELOG.md updated."

# Quality + data gate — the single full validation pass, before any git
# state is created. (preflight may regenerate gitignored static/data;
# the cleanliness gate above and everything committed below are
# unaffected either way.)
"$SCRIPTS_DIR/lib/preflight.sh"

# Bump version without auto-commit or auto-tag
pnpm version "$BUMP" --no-git-tag-version --no-git-checks

VERSION=$(jq -r '.version' package.json)

# Stage version bump + changelog
git add package.json CHANGELOG.md

# Create release commit
git commit -m "Release v$VERSION"

git repull

# Tag it
git tag "v$VERSION"

git push
git push origin "v$VERSION"

echo "✓ Release v$VERSION created."

echo "Building and deploying v$VERSION..."
"$SCRIPTS_DIR/lib/ship.sh"
