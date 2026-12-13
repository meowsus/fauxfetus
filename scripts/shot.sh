#!/bin/sh
# Visual verification driver: fresh preview server -> headless Firefox screenshots.
#
# Usage:
#   pnpm shot [topic] [--build] [--port N] [--widths 390,800,1440] [--height H] [url...]
#
# - Builds when `build/` is missing or sources are newer (skip with --build to force).
# - Owns the preview lifecycle: detects a stale server by probing an immutable chunk
#   referenced by the served HTML (sirv caches that map at boot), kills by exact PID
#   from `ss -tlnp` (pgrep patterns never match vite's real cmdline), restarts.
# - Screenshots into .ffshots/<topic>/ (gitignored). Derived default pages come from
#   the real catalog; pass URLs to override.
set -eu

cd "$(dirname "$0")/.."

topic='snap'
port=4173
widths=390,800,1440
height=800
force_build=0
urls=''

while [ $# -gt 0 ]; do
	case "$1" in
		--build) force_build=1 ;;
		--port) port=$2; shift ;;
		--widths) widths=$2; shift ;;
		--height) height=$2; shift ;;
		-*) echo "shot: unknown flag $1" >&2; exit 2 ;;
		*)
			case "$1" in
				http://* | https://* | /*) urls="$urls $1" ;;
				*) topic=$1 ;;
			esac
			;;
	esac
	shift
done

if [ -z "$urls" ]; then
	urls="$(node -e '
const c = require("./static/data/catalog.json");
const lines = ["/", "/news/"];
const a = c.artists[0];
if (a && a.albums[0]) {
	const al = a.albums[0];
	if (al.tracks[0]) lines.push(`/artists/${a.slug}/${al.slug}/${al.tracks[0].slug}/`);
}
const comp = c.compilations[0];
if (comp) lines.push(`/compilations/${comp.slug}/`);
console.log(lines.join("\n"));
')"
fi

# --- build ---------------------------------------------------------------

if [ "$force_build" -eq 1 ] || [ ! -f build/index.html ]; then
	echo "shot: building (pnpm build)"
	pnpm build
elif [ -n "$(find src packages static content \( -name node_modules -prune \) -o -type f -newer build/index.html -print -quit 2>/dev/null)" ]; then
	echo "shot: sources are newer than build/ — rebuild first: pnpm build (or pnpm shot --build)" >&2
	exit 1
fi

# --- preview lifecycle ---------------------------------------------------

base="http://127.0.0.1:$port"

preview_pid() {
	ss -tlnp 2>/dev/null |
		awk -v p=":$port" '$4 ~ p"$"' |
		sed -n 's/.*pid=\([0-9]*\).*/\1/p' |
		head -1
}

probe_served_chunk() {
	# The zombie signature: page HTML re-reads fresh, but sirv's boot-time immutable
	# map is stale, so a chunk the HTML references 404s. Grab the first one and HEAD it.
	chunk="$(curl -fsS "$base/" 2>/dev/null |
		grep -oE '/_app/immutable/[^"]+\.(js|css)' |
		head -1 || true)"
	[ -n "$chunk" ] || return 1
	code="$(curl -s -o /dev/null -w '%{http_code}' "$base$chunk" || echo 000)"
	[ "$code" = '200' ]
}

stop_preview() {
	pid="$(preview_pid)"
	[ -n "$pid" ] || return 0
	# Kill by exact PID. NEVER pkill -f 'vite' — the pattern matches nothing useful
	# (cmdline is `vite/bin/vite.js preview`) and can catch this very shell.
	kill "$pid" 2>/dev/null || true
	i=0
	while [ $i -lt 20 ]; do
		[ -z "$(preview_pid)" ] && break
		sleep 0.5
		i=$((i + 1))
	done
	if [ -n "$(preview_pid)" ]; then
		kill -9 "$(preview_pid)" 2>/dev/null || true
		sleep 0.5
	fi
}

start_preview() {
	setsid nohup node_modules/.bin/vite preview --port "$port" \
		>"${TMPDIR:-/tmp}/shot-preview.log" 2>&1 </dev/null &
	i=0
	while [ $i -lt 60 ]; do
		if curl -fsS -o /dev/null "$base/" 2>/dev/null; then
			probe_served_chunk && return 0
		fi
		sleep 0.5
		i=$((i + 1))
	done
	echo "shot: preview never came up healthy on :$port (log: ${TMPDIR:-/tmp}/shot-preview.log)" >&2
	exit 1
}

if [ "$(preview_pid)" != '' ]; then
	if probe_served_chunk; then
		echo "shot: reusing healthy preview on :$port (pid $(preview_pid))"
	else
		echo 'shot: preview is serving a stale map (zombie) — restarting it'
		stop_preview
		start_preview
	fi
else
	start_preview
fi

# --- firefox -------------------------------------------------------------

ff_profile="${FF_PROFILE:-$HOME/ffprof}"

# A past hung headless instance locks the profile directory; clear only that exact path.
for pid in $(pgrep -f -- "-profile $ff_profile" 2>/dev/null); do
	kill "$pid" 2>/dev/null || true
done
sleep 1

shots_root="$(pwd -P)/.ffshots/$topic"
mkdir -p "$shots_root"

failures=0
oldifs=$IFS
IFS=','
for w in $widths; do
	IFS=$oldifs
	for url in $urls; do
		label=$(printf '%s' "$url" | sed 's#^/##; s#/$##; s#/#-#g')
		[ -n "$label" ] || label=home
		out="$shots_root/$label-$w.png"
		if timeout 90 firefox -headless --no-remote --profile "$ff_profile" \
			--window-size="$w,$height" --screenshot "$out" \
			"$base$url" >/dev/null 2>&1 && [ -f "$out" ]; then
			echo "shot: $out"
		else
			echo "shot: FAILED $url at ${w}px (expected $out)" >&2
			failures=$((failures + 1))
		fi
		IFS=','
	done
	IFS=$oldifs
done

if [ "$failures" -gt 0 ]; then
	echo "shot: $failures screenshot(s) failed" >&2
	false
fi
echo "shot: done — $shots_root"
