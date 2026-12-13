/**
 * Client-side diagnostics for the Gapless5-backed player.
 *
 * Why this exists: a skip on a stressed connection can latch the engine into
 * a dead state that only an app restart clears — the audio element's `error`
 * event ends in a terminal Error state the library never reloads, and a
 * rejected `play()` promise can strand a source in its Starting state. This
 * site is static-only (no backend to receive logs), so the ring buffer lives
 * in localStorage, which survives the very app restart the user needs to
 * recover. The queue head hosts the copy button (`log`) that dumps the
 * buffer for pasting into a bug report.
 *
 * Events are transport-shaped — commands, callbacks, stalls — never
 * per-tick: the watchdog only writes when playback freezes, which is the
 * choke signature. Incidents — `error` / `stall` / `mismatch` / `recover` —
 * additionally snapshot into a capped, newest-first list under their own
 * storage key, so a later healthy session never erases the ring of an
 * earlier bad one. Storage failures (private mode, quota) degrade to silent
 * memory-only logging; diagnostics must never break playback.
 */

const STORAGE_KEY = 'ff-player-diag/v1';
const INCIDENTS_KEY = 'ff-player-diag-incidents/v1';
const MAX_ENTRIES = 300;
const MAX_INCIDENTS = 20;
const INCIDENT_TAIL = 30;
const MAX_VALUE_CHARS = 160;

/** Transport-shaped events only — the closed set the log is allowed to grow. */
export type PlayerDiagEvent =
	| 'boot'
	| 'command'
	| 'error'
	| 'finished-all'
	| 'load'
	| 'load-playlist'
	| 'load-start'
	| 'mismatch'
	| 'network'
	| 'pause'
	| 'play'
	| 'radio-continue'
	| 'radio-fetch'
	| 'radio-fetch-failed'
	| 'radio-topup'
	| 'recover'
	| 'stall'
	| 'stall-clear'
	| 'stop'
	| 'switch'
	| 'track-end'
	| 'unload'
	| 'visibility'
	| 'waiting';

export type PlayerDiagData = Record<string, string | number | boolean>;

interface PlayerDiagEntry {
	t: string;
	e: PlayerDiagEvent;
	s?: string;
	d?: PlayerDiagData;
}

/** One dead-state snapshot: the incident entry plus the ring's last tail. */
interface PlayerDiagIncident {
	entry: PlayerDiagEntry;
	tail: PlayerDiagEntry[];
}

/** Which events count as incidents — every flavour of playback going wrong. */
const INCIDENT_EVENTS: ReadonlySet<PlayerDiagEvent> = new Set([
	'error',
	'mismatch',
	'recover',
	'stall'
]);

let entries: PlayerDiagEntry[] | null = null;
let incidents: PlayerDiagIncident[] | null = null;
let session: string | null = null;

/**
 * Browser context, probed through optional shapes so this module stays
 * import-safe under prerender (the Player component's script is imported
 * server-side even though nothing here runs there).
 */
function browserEnv(): { ua: string; online: boolean; visibility: string } {
	const g = globalThis as {
		navigator?: { userAgent: string; onLine: boolean };
		document?: { visibilityState: string };
	};
	return {
		online: g.navigator?.onLine ?? false,
		ua: g.navigator?.userAgent ?? 'unavailable',
		visibility: g.document?.visibilityState ?? 'unknown'
	};
}

function storage(): Storage | null {
	const s = (globalThis as { localStorage?: Storage }).localStorage;
	if (!s) return null;
	return s;
}

function load(): PlayerDiagEntry[] {
	if (entries) return entries;
	const s = storage();
	if (s) {
		try {
			const parsed: unknown = JSON.parse(s.getItem(STORAGE_KEY) ?? '[]');
			entries = Array.isArray(parsed) ? (parsed as PlayerDiagEntry[]) : [];
			return entries;
		} catch {
			// corrupt log — start fresh
		}
	}
	entries = [];
	return entries;
}

function loadIncidents(): PlayerDiagIncident[] {
	if (incidents) return incidents;
	const s = storage();
	if (s) {
		try {
			const parsed: unknown = JSON.parse(s.getItem(INCIDENTS_KEY) ?? '[]');
			incidents = Array.isArray(parsed) ? (parsed as PlayerDiagIncident[]) : [];
			return incidents;
		} catch {
			// corrupt store — start fresh
		}
	}
	incidents = [];
	return incidents;
}

function persist(): void {
	const s = storage();
	if (!s) return;
	try {
		s.setItem(STORAGE_KEY, JSON.stringify(entries));
	} catch {
		// quota / private mode — logging must never break playback
	}
}

function persistIncidents(): void {
	const s = storage();
	if (!s) return;
	try {
		s.setItem(INCIDENTS_KEY, JSON.stringify(incidents));
	} catch {
		// quota / private mode — logging must never break playback
	}
}

/**
 * Page-load identity, stamped on every entry so a dump slices into visits.
 * Guarded crypto — Node and the Storybook workbench may expose no
 * `randomUUID`; the wall-clock fallback still groups a visit. Session ids
 * are short by design: they group, they don't identify.
 */
function sessionId(): string {
	if (session) return session;
	const g = globalThis as { crypto?: { randomUUID?: () => string } };
	const uuid = g.crypto?.randomUUID?.();
	session = uuid ? uuid.slice(0, 8) : Math.random().toString(36).slice(2, 8);
	return session;
}

/**
 * Build identity: the vite `__GIT_SHA__` define pins the commit serving the
 * page as a literal, inlined at build time (the bare identifier is what the
 * define rewrites — a property read of the global never would be). The
 * ambient declaration keeps the bare reference typechecked; a host without
 * the define (none in the current pipeline — the project's vite config
 * loads for every consumer) throws at the read and falls back to 'unknown'.
 * Never emitted for data; the incident store stays client-local either way.
 */
declare const __GIT_SHA__: string;

export function buildSha(): string {
	try {
		return __GIT_SHA__;
	} catch {
		return 'unknown';
	}
}

/** Page path at capture time, guarded for non-browser hosts — entries from
 * prerender/workbench contexts read 'unknown'. */
export function pagePath(): string {
	const g = globalThis as { location?: { pathname: string } };
	return g.location?.pathname ?? 'unknown';
}

function clamp(value: string): string {
	return value.length > MAX_VALUE_CHARS ? `${value.slice(0, MAX_VALUE_CHARS)}…` : value;
}

// pi-lens-ignore: ast-grep-no-runtime-typeof — domain narrowing on the
// PlayerDiagData union; truncation is a string-only concern by design.
function sanitize(data: PlayerDiagData): PlayerDiagData {
	return Object.fromEntries(
		Object.entries(data).map(([key, value]) => [
			key,
			typeof value === 'string' ? clamp(value) : value
		])
	);
}

/** Whether the page is currently hidden — the client proxy for
 * "backgrounded" (the dump head's visibility is only the state at dump
 * time). Guarded like browserEnv so non-browser hosts read false. */
function pageHidden(): boolean {
	const g = globalThis as { document?: { visibilityState?: string } };
	return g.document?.visibilityState === 'hidden';
}

/** Append one transport event to the ring buffer, persist it, and snapshot
 * incidents so an early bad session outlives a later healthy one. Entries
 * written while the page is hidden gain a `bg: true` stamp: backgrounded
 * playback is where browsers throttle timers and network work, so every
 * event self-describes the regime it fired under — a dump shows the
 * "worse when backgrounded" pattern without interleaving transitions. */
export function logPlayerEvent(event: PlayerDiagEvent, data?: PlayerDiagData): void {
	const list = load();
	const carry = pageHidden() ? { ...data, bg: true } : data;
	const entry: PlayerDiagEntry = { e: event, s: sessionId(), t: new Date().toISOString() };
	if (carry) entry.d = sanitize(carry);
	list.push(entry);
	// incidents snapshot before the ring trim, so a tail rides along: the
	// last ~30 entries ending at the incident itself
	if (INCIDENT_EVENTS.has(event)) snapshotIncident(entry, list.slice(-INCIDENT_TAIL));
	entries = list.slice(-MAX_ENTRIES);
	persist();
}

function snapshotIncident(entry: PlayerDiagEntry, tail: PlayerDiagEntry[]): void {
	const list = loadIncidents();
	// newest-first, capped — the incident list, not the ring, must survive
	// across sessions
	incidents = [{ entry, tail }, ...list].slice(0, MAX_INCIDENTS);
	persistIncidents();
}

function describeEntry(entry: PlayerDiagEntry, indent = ''): string {
	const { d, e, s, t } = entry;
	return `${indent}${t}  ${s ?? '—'}  ${e}${d ? `  ${JSON.stringify(d)}` : ''}`;
}

/** Human-readable export — one line per event, for pasting into a bug report.
 * Head carries build identity and per-event counts; incidents (newest first,
 * each with its ring tail) come before the full ring. */
export function getPlayerDiagnosticDump(): string {
	const list = load();
	const shots = loadIncidents();
	const { online, ua, visibility } = browserEnv();
	const bgEvents = list.filter(({ d }) => d?.['bg'] === true).length;
	const counts = new Map<PlayerDiagEvent, number>();
	for (const { e } of list) counts.set(e, (counts.get(e) ?? 0) + 1);
	const tally = [...counts.entries()]
		.sort(([a, ca], [b, cb]) => cb - ca || a.localeCompare(b))
		.map(([e, n]) => `${e}×${n}`)
		.join(' · ');
	const head = [
		`fauxfetus player diagnostics — ${new Date().toISOString()}`,
		`build: ${buildSha()} · session: ${sessionId()}`,
		`ua: ${ua}`,
		`online: ${online} · visibility: ${visibility} · backgrounded events: ${bgEvents}/${list.length}`,
		`ring: ${list.length} entries${tally ? ` — ${tally}` : ''}`,
		`incidents: ${shots.length}`
	];
	const incidentLines = shots.flatMap(({ entry, tail }, i) => [
		`${describeEntry(entry)}  — incident ${i + 1} of ${shots.length}`,
		...tail.map((line) => describeEntry(line, '  '))
	]);
	const ringLines = list.map((entry) => describeEntry(entry));
	return [...head, '--- incidents ---', ...incidentLines, '--- ring ---', ...ringLines].join('\n');
}
