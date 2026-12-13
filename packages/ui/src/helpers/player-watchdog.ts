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
 *
 * Load patience (2026-12-12 car log): the original 2.5s recovery window
 * could not distinguish a parked-dead source from a merely slow in-flight
 * load — on a weak mobile connection every hop discarded the buffering
 * load and armed another 2.5s deadline on the next track, a self-
 * sustaining skip cascade (8 recoveries, dur:0 pos:0, nine tracks in
 * ~22s) that ended only when one load squeaked under 1.6s. At the
 * deadline a load still in flight is buffering, not parked: the check
 * defers once onto an extended window before concluding hung.
 */
import type { Gapless5 } from '@regosen/gapless-5';
import { logPlayerEvent } from './player-diagnostics';

const WATCHDOG_TICK_MS = 2000;
/** Shared hysteresis: both frozen signatures must hold this long to log. */
const FROZEN_AFTER_MS = 8000;
const FROZEN_MOVE_THRESHOLD_MS = 250;
const RECOVER_AFTER_MS = 2500;
/** One-shot patience extension for an in-flight load, on top of the base
 * deadline: 2.5s + 7.5s ≈ 10s before a never-loaded track is hung. */
const EXTENDED_RECOVER_MS = 7500;

/** Handles the Player component keeps: it constructs the monitors, fires
 * start/cancel/schedule from its callbacks, and stops everything on unmount. */
interface PlayerMonitors {
	cancelRecovery(): void;
	/** onloadstart: a load is in flight anywhere in the engine. */
	markLoadStart(): void;
	/** onload/onerror: the in-flight load resolved (full or failed). */
	markLoadEnd(): void;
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
		/** whether this arm already spent its one patience extension */
		extendedPatience: false,
		/** watchdog: clock the current frozen candidate started holding. */
		frozenAt: null as number | null,
		/** watchdog: which signature is being clocked right now. */
		frozenKind: null as 'mismatch' | 'stall' | null,
		/** watchdog: which signature has already been logged and never reset. */
		frozenLogged: null as 'mismatch' | 'stall' | null,
		lastWatchedPos: 0,
		/** load-started without load/error: partial buffered playback keeps
		 * the load open, so only the play callback (not onload) reliably
		 * ends the patience. Imprecise on preloads is fine — worst case is
		 * one extra patience extension on a genuinely dead source. */
		loadPending: false,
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
	// onto it parks the session SILENTLY — no play callback, no new error,
	// and no fresh load either (the failed source never reloads). Any later
	// skip inherits the dead wasPlaying, so the ride stays mute until an
	// app restart. The park signature is decidable: a switch/error landed,
	// then neither a play nor a load-start follows within 2.5s while the
	// app still believes it is playing — hop forward with forcePlay.
	//
	// A load that DID start is the competing 2026-12-12 signature (slow
	// mobile data): give it one patience extension before concluding hung,
	// so weak networks can finish buffering instead of being skipped in a
	// load-restarting loop.
	function fireRecovery(cause: 'error' | 'switch'): void {
		const player = engine();
		if (!player) return;
		// engine playing/starting (incl. queued play) or an honest
		// user pause — not the park signature
		if (player.isPlaying() || !storePlaying()) return;
		if (state.loadPending && !state.extendedPatience) {
			// buffering, not parked: defer once, then judge hung
			state.extendedPatience = true;
			state.recoveryTimer = setTimeout(() => {
				state.recoveryTimer = null;
				fireRecovery(cause);
			}, EXTENDED_RECOVER_MS);
			return;
		}
		logPlayerEvent('recover', {
			cause,
			from: player.getTrack(),
			index: player.getIndex(),
			waited: state.extendedPatience
		});
		player.next(null, true, null);
	}

	function scheduleRecovery(cause: 'error' | 'switch'): void {
		cancelRecovery();
		state.extendedPatience = false;
		state.recoveryTimer = setTimeout(() => {
			state.recoveryTimer = null;
			fireRecovery(cause);
		}, RECOVER_AFTER_MS);
	}

	function cancelRecovery(): void {
		if (state.recoveryTimer !== null) {
			clearTimeout(state.recoveryTimer);
			state.recoveryTimer = null;
		}
	}

	/** A load started anywhere in the engine: buffering is life. The flag
	 * only shapes the recovery check (see loadPending) and outlives the
	 * timer — play/pause cancel the timer but not the evidence. */
	function markLoadStart(): void {
		state.loadPending = true;
	}

	function markLoadEnd(): void {
		state.loadPending = false;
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

	return {
		cancelRecovery,
		markLoadEnd,
		markLoadStart,
		scheduleRecovery,
		startWatchdog,
		stop
	};
}
