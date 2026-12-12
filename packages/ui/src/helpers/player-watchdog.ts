/**
 * Dead-state monitoring for the Gapless5-backed player, extracted from the
 * Player component: gapless-5 latches dead on skip failures but keeps
 * reporting play state — an audio-element error ends in a terminal Error
 * state it never reloads, and a rejected play() promise strands a source in
 * Starting. Both LOOK like playing while position freezes. The watchdog
 * detects that signature directly (onerror alone cannot see the
 * swallowed-rejection path); the recovery timer hops the session forward
 * onto the next healthy track when a park is decidable.
 *
 * The engine handle and the app's `isPlaying` read are passed explicitly —
 * context APIs are init-only, and this helper must stay a pure factory
 * (see helpers/radio for the same pattern).
 */
import type { Gapless5 } from '@regosen/gapless-5';
import { logPlayerEvent } from './player-diagnostics';

const WATCHDOG_TICK_MS = 2000;
/** Shared hysteresis: both frozen signatures must hold this long to log. */
const FROZEN_AFTER_MS = 8000;
const FROZEN_MOVE_THRESHOLD_MS = 250;
const RECOVER_AFTER_MS = 2500;

/** Handles the Player component keeps: it constructs the monitors, fires
 * start/cancel/schedule from its callbacks, and stops everything on unmount. */
interface PlayerMonitors {
	cancelRecovery(): void;
	scheduleRecovery(cause: 'error' | 'switch'): void;
	startWatchdog(): void;
	stop(): void;
}

/** Per-tick classification of the frozen snapshot. Engine playing = the
 * classic stall (Error/Starting latch); engine honestly paused while the
 * app store still says playing = the inverse dead state an engine-only
 * watch cannot see — nothing moves, the pill says playing, audio silent. */
function classifyFrozen(
	moved: boolean,
	enginePlaying: boolean,
	storePlaying: boolean
): 'mismatch' | 'stall' | null {
	if (moved) return null;
	if (enginePlaying) return 'stall';
	return storePlaying ? 'mismatch' : null;
}

export function createPlayerMonitors(
	engine: () => Gapless5 | null,
	storePlaying: () => boolean
): PlayerMonitors {
	const state = {
		/** watchdog: clock the current frozen candidate started holding. */
		frozenAt: null as number | null,
		/** watchdog: which signature is being clocked right now. */
		frozenKind: null as 'mismatch' | 'stall' | null,
		/** watchdog: which signature has already been logged and never reset. */
		frozenLogged: null as 'mismatch' | 'stall' | null,
		lastWatchedPos: 0,
		recoveryTimer: null as ReturnType<typeof setTimeout> | null,
		watchdogId: null as ReturnType<typeof setInterval> | null
	};

	// ── Diagnostics watchdog ───────────────────────────────────────────────
	// Detect movement stalls between ticks and clock the frozen signature
	// with hysteresis before logging. A signature flip restarts the window.
	function startWatchdog(): void {
		if (state.watchdogId !== null) return;
		state.watchdogId = setInterval(() => {
			const player = engine();
			if (!player) return;
			const pos = player.getPosition();
			const moved = pos > state.lastWatchedPos + FROZEN_MOVE_THRESHOLD_MS;
			state.lastWatchedPos = pos;

			const kind = classifyFrozen(moved, player.isPlaying(), storePlaying());
			if (kind !== null) {
				if (state.frozenKind !== kind) {
					// the frozen snapshot changed shape — restart the window
					state.frozenKind = kind;
					state.frozenAt = Date.now();
					return;
				}
				if (
					state.frozenLogged !== kind &&
					Date.now() - (state.frozenAt ?? Date.now()) >= FROZEN_AFTER_MS
				) {
					state.frozenLogged = kind;
					logPlayerEvent(kind, {
						dur: Math.round(player.currentLength()),
						index: player.getIndex(),
						pos: Math.round(pos),
						track: player.getTrack()
					});
				}
				return;
			}
			// progress, or an honest pause on both sides, resets the window;
			// one shared clear event covers both logged kinds
			if (state.frozenLogged !== null) logPlayerEvent('stall-clear');
			state.frozenAt = null;
			state.frozenKind = null;
			state.frozenLogged = null;
		}, WATCHDOG_TICK_MS);
	}

	// ── Dead-source recovery ───────────────────────────────────────────────
	// Evidence from the 2026-11-27 car log: a preload can fail with
	// MEDIA_ELEMENT_ERROR (Chrome rejects the decode mid-file), the source
	// latches into the engine's terminal Error state, and the next advance
	// onto it parks the session SILENTLY — no play callback, no new error.
	// Any later skip inherits the dead wasPlaying, so the ride stays mute
	// until an app restart. The park signature is decidable: a switch/error
	// landed, then neither a play nor a load-start follows within 2.5s while
	// the app still believes it is playing. Any sign of life cancels the
	// check; on fire, hop forward with forcePlay to the next healthy track.
	function scheduleRecovery(cause: 'error' | 'switch'): void {
		cancelRecovery();
		state.recoveryTimer = setTimeout(() => {
			state.recoveryTimer = null;
			const player = engine();
			if (!player) return;
			// engine playing/starting (incl. queued play) or an honest
			// user pause — not the park signature
			if (player.isPlaying() || !storePlaying()) return;
			logPlayerEvent('recover', {
				cause,
				from: player.getTrack(),
				index: player.getIndex()
			});
			player.next(null, true, null);
		}, RECOVER_AFTER_MS);
	}

	function cancelRecovery(): void {
		if (state.recoveryTimer !== null) {
			clearTimeout(state.recoveryTimer);
			state.recoveryTimer = null;
		}
	}

	function stop(): void {
		stopWatchdog();
		cancelRecovery();
	}

	function stopWatchdog(): void {
		if (state.watchdogId === null) return;
		clearInterval(state.watchdogId);
		state.watchdogId = null;
	}

	return { cancelRecovery, scheduleRecovery, startWatchdog, stop };
}
