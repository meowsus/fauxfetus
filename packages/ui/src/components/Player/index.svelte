<script lang="ts">
	import { onMount } from 'svelte';
	import { on } from 'svelte/events';
	import { SvelteMap } from 'svelte/reactivity';
	import type { Gapless5 } from '@regosen/gapless-5';
	import type { Track } from '@fauxfetus/data-generator';
	import { getPlayerContext, getPlayerActions, type PlayerActions } from '../../context/player';
	import {
		updateMediaSessionMetadata,
		updateMediaSessionPlaybackState
	} from '../../helpers/media-session';
	import { logPlayerEvent, type PlayerDiagData } from '../../helpers/player-diagnostics';
	import {
		getAudioUrl,
		queueDrawerRows,
		RADIO_PLAYLIST_SIZE,
		sampleRadioPlaylist,
		startRadio,
		topUpRadioIfNearEnd
	} from '../../helpers/radio';

	// Presentational player: the bar's track link resolves app-side and the
	// closure rides in (the queue rows are context-driven play triggers).
	interface Props {
		toHref: (track: Track) => string;
	}

	let { toHref }: Props = $props();

	const playerStore = getPlayerContext();
	const playerActionsStore = getPlayerActions();
	const { isPlaying, isRadio } = $derived($playerStore);

	let player: Gapless5 | null = $state(null);
	let queueOpen = $state(false);

	// Fine-grained local $state for high-frequency progress data.
	// Kept OUT of the shared Writable store so that 37×/sec ticks from
	// Gapless5 only re-render the player pill — not every store subscriber.
	let position = $state(0);
	let duration = $state(0);

	/**
	 * Map from audio URL path (as known by Gapless5) back to our Track object.
	 * Keeps our playlist data in sync with Gapless5's internal track list.
	 */
	const trackMap = new SvelteMap<string, Track>();

	const currentTrack = $derived.by(() => {
		const { currentTrackIndex, playlist } = $playerStore;
		return currentTrackIndex != null ? playlist[currentTrackIndex] : null;
	});

	/** Queue = the full playlist; the playing row is marked in place, so
	 * advancing a track moves one badge instead of reflowing the list. */
	const playlist = $derived($playerStore.playlist);
	const currentIndex = $derived($playerStore.currentTrackIndex);

	/** The drawer's rows: album queues list every entry with the playing
	 * row marked in place; radio reslices to now + next via radioQueueRows
	 * — a sample list is machinery the listener never chose. */
	/** The drawer's rows: album queues list every entry with the playing
	 * row marked in place; radio reslices to now + next. */
	const queueRows = $derived(queueDrawerRows(playlist, currentIndex, isRadio));

	/** The queue's scroller: anchor for the scroll-current-into-view effect. */
	let scrollEl: HTMLDivElement | null = $state(null);
	/** The plate itself (queue + bar): the click-out boundary for the
	 * queue drawer — the bar's controls stay inside it, so playing or
	 * scrolling the pill never shuts the list. */
	let plateEl: HTMLElement | null = $state(null);

	/** Chord-line progress (0–100) feeding the pill's gradient hairline —
	 * the one motion moment in this design, and it tracks real audio time. */
	const progress = $derived(
		duration > 0 ? Math.min(100, Math.max(0, (position / duration) * 100)) : 0
	);

	function formatTime(ms: number): string {
		const total = Math.floor(ms / 1000);
		const m = Math.floor(total / 60);
		return `${m}:${String(total % 60).padStart(2, '0')}`;
	}

	/* Real data is law: until the audio element reports a duration, the time
	 * readout shows position only — no invented total. */
	const timeText = $derived(
		duration > 0 ? `${formatTime(position)} / ${formatTime(duration)}` : formatTime(position)
	);

	// ── PlayerActions implementation ────────────────────────────────────

	/**
	 * Replace Gapless5's playlist with new tracks and jump to startIndex.
	 * This is the single entry point for changing what's playing.
	 */
	function loadPlaylist(
		tracks: Track[],
		startIndex: number,
		options: { isRadio?: boolean } = {}
	): void {
		logPlayerEvent('load-playlist', {
			count: tracks.length,
			radio: options.isRadio ?? false,
			start: startIndex
		});
		if (!player) return;

		// One resolution feeds both the diagnostic and the store update:
		// album loads pass isRadio:false explicitly, radio loads true.
		const isRadioSession = options.isRadio ?? $playerStore.isRadio;

		// Stop current playback before swapping tracks
		player.stop();
		player.removeAllTracks();

		// Rebuild track map — its keys double as the radio session's used-URL
		// set, so a top-up never samples what the session already queued
		trackMap.clear();
		for (const track of tracks) {
			const url = getAudioUrl(track);
			trackMap.set(url, track);
			player.addTrack(url);
		}

		// Update store
		playerStore.update((state) => ({
			...state,
			currentTrackIndex: startIndex,
			isPlaying: false,
			isRadio: isRadioSession,
			playlist: tracks
		}));

		// Reset progress state
		position = 0;
		duration = 0;

		// Jump to the requested track and start playback
		player.gotoTrack(startIndex, true);
	}

	/** Evergreen radio top-up; the mechanic lives in helpers/radio, the
	 * engine guard here. */
	function maybeTopUpRadio(): void {
		if (player) topUpRadioIfNearEnd(playerStore, player, trackMap);
	}

	/** Where a transport command came from — widget taps vs car Media Session. */
	type Via = 'ui' | 'mediasession';

	function doPlay(): void {
		logPlayerEvent('command', { kind: 'play' });
		player?.play();
	}

	function doPause(): void {
		logPlayerEvent('command', { kind: 'pause' });
		player?.pause();
	}

	function doTogglePlay(): void {
		logPlayerEvent('command', { kind: isPlaying ? 'pause' : 'play' });
		player?.playpause();
	}

	function doPrev(via: Via): void {
		logPlayerEvent('command', { kind: 'prev', via });
		player?.prevtrack();
	}

	function doNext(via: Via): void {
		// forcePlay rides on the app's belief that music is playing: a normal
		// skip continues playback, and a skip out of a silently-parked dead
		// source (wasPlaying is false on it) still resumes — see recovery note
		const data: PlayerDiagData = { force: isPlaying, kind: 'next', via };
		if (currentIndex != null) data['from'] = currentIndex;
		logPlayerEvent('command', data);
		player?.next(null, isPlaying, null);
	}

	function doJumpTo(index: number): void {
		logPlayerEvent('command', { kind: 'jump', to: index });
		player?.gotoTrack(index, true);
	}

	const actions: PlayerActions = {
		// onplay syncs the store index, so a bare gotoTrack is enough
		jumpTo: doJumpTo,
		loadPlaylist,
		next: () => {
			doNext('ui');
		},
		pause: doPause,
		play: doPlay,
		prev: () => {
			doPrev('ui');
		},
		togglePlay: doTogglePlay
	};

	// ── Gapless5 callbacks → store sync ────────────────────────────────

	function handlePlay(trackPath: string): void {
		cancelRecovery();
		logPlayerEvent('play', { track: trackPath });
		const track = trackMap.get(trackPath);
		const index = track ? $playerStore.playlist.indexOf(track) : (player?.getIndex() ?? -1);

		playerStore.update((state) => ({
			...state,
			currentTrackIndex: index >= 0 ? index : state.currentTrackIndex,
			isPlaying: true
		}));
		updateMediaSessionPlaybackState(true);
		maybeTopUpRadio();
	}

	function handlePause(trackPath: string): void {
		cancelRecovery();
		logPlayerEvent('pause', { track: trackPath });
		playerStore.update((state) => ({ ...state, isPlaying: false }));
		updateMediaSessionPlaybackState(false);
	}

	function handleStop(trackPath: string): void {
		cancelRecovery();
		logPlayerEvent('stop', { track: trackPath });
		playerStore.update((state) => ({ ...state, isPlaying: false }));
		updateMediaSessionPlaybackState(false);
	}

	function handleNext(fromPath: string, toPath: string): void {
		logPlayerEvent('switch', { direction: 'next', from: fromPath, to: toPath });
		scheduleRecovery('switch');
		const fromTrack = trackMap.get(fromPath);
		const fromIndex = fromTrack
			? $playerStore.playlist.indexOf(fromTrack)
			: (player?.getIndex() ?? -1);
		const nextIndex = fromIndex >= 0 ? fromIndex + 1 : -1;

		// The next track is playing, advance our index
		if (nextIndex >= 0 && nextIndex < $playerStore.playlist.length) {
			playerStore.update((state) => ({ ...state, currentTrackIndex: nextIndex }));
		}
		maybeTopUpRadio();
	}

	function handlePrev(fromPath: string, toPath: string): void {
		logPlayerEvent('switch', { direction: 'prev', from: fromPath, to: toPath });
		scheduleRecovery('switch');
		const toTrack = trackMap.get(toPath);
		const toIndex = toTrack ? $playerStore.playlist.indexOf(toTrack) : (player?.getIndex() ?? -1);

		if (toIndex >= 0) {
			playerStore.update((state) => ({ ...state, currentTrackIndex: toIndex }));
		}
		maybeTopUpRadio();
	}

	// ── High-frequency time updates (rAF-batched) ───────────────────────

	/** Pending time-update payload from Gapless5, awaiting the next paint. */
	let pendingTimeMs = -1;
	let pendingTrackIndex = -1;
	let rafId: number | null = null;

	function handleTimeUpdate(currentTimeMs: number, currentTrackIndex: number): void {
		pendingTimeMs = currentTimeMs;
		pendingTrackIndex = currentTrackIndex;
		rafId ??= requestAnimationFrame(flushTimeUpdate);
	}

	function flushTimeUpdate(): void {
		rafId = null;

		// Update fine-grained local state (only re-renders consumers of these)
		position = pendingTimeMs;
		duration = player?.currentLength() ?? 0;

		// Sync track index into the shared store, but only when it actually changed
		if (pendingTrackIndex >= 0 && pendingTrackIndex !== $playerStore.currentTrackIndex) {
			playerStore.update((state) => ({ ...state, currentTrackIndex: pendingTrackIndex }));
		}
	}

	function handleFinishedAll(): void {
		const { allTracks, isRadio } = $playerStore;

		if (isRadio && allTracks.length > 0) {
			// Auto-continue radio: generate fresh playlist and keep playing
			const newPlaylist = sampleRadioPlaylist(allTracks, RADIO_PLAYLIST_SIZE);
			logPlayerEvent('radio-continue', { count: newPlaylist.length });
			loadPlaylist(newPlaylist, 0, { isRadio: true });
		} else {
			logPlayerEvent('finished-all');
			playerStore.update((state) => ({ ...state, isPlaying: false }));
			updateMediaSessionPlaybackState(false);
		}
	}

	// ── Diagnostics watchdog ──────────────────────────────────────────
	// gapless-5 latches dead on skip failures but keeps reporting play
	// state — an audio-element error ends in a terminal Error state it
	// never reloads, and a rejected play() promise strands a source in
	// Starting. Both LOOK like playing while position freezes; detect
	// that signature directly, since onerror alone cannot see the
	// swallowed-rejection path.

	const WATCHDOG_TICK_MS = 2000;
	const STALL_AFTER_MS = 8000;
	const STALL_MOVE_THRESHOLD_MS = 250;
	let watchdogId: ReturnType<typeof setInterval> | null = null;
	let lastWatchedPos = 0;
	let firstStallAt: number | null = null;
	let stallLogged = false;

	function startDiagnosticsWatchdog(): void {
		if (watchdogId !== null) return;
		watchdogId = setInterval(() => {
			if (!player) return;
			const pos = player.getPosition();
			const moved = pos > lastWatchedPos + STALL_MOVE_THRESHOLD_MS;
			lastWatchedPos = pos;

			// progress or an honest paused state resets the stall window
			if (moved || !player.isPlaying()) {
				if (stallLogged) logPlayerEvent('stall-clear');
				firstStallAt = null;
				stallLogged = false;
				return;
			}
			if (firstStallAt === null) {
				firstStallAt = Date.now();
				return;
			}
			if (!stallLogged && Date.now() - firstStallAt >= STALL_AFTER_MS) {
				stallLogged = true;
				logPlayerEvent('stall', {
					dur: Math.round(player.currentLength()),
					index: player.getIndex(),
					pos: Math.round(pos),
					track: player.getTrack()
				});
			}
		}, WATCHDOG_TICK_MS);
	}

	function stopDiagnosticsWatchdog(): void {
		if (watchdogId === null) return;
		clearInterval(watchdogId);
		watchdogId = null;
	}

	// ── Dead-source recovery ──────────────────────────────────────────
	// Evidence from the 2026-11-27 car log: a preload can fail with
	// MEDIA_ELEMENT_ERROR (Chrome rejects the decode mid-file), the
	// source latches into the engine's terminal Error state, and the
	// next advance onto it parks the session SILENTLY — no play callback,
	// no new error. Any later skip inherits the dead wasPlaying, so the
	// ride stays mute until an app restart. The park signature is
	// decidable: a switch/error landed, then neither a play nor a
	// load-start follows within 2.5s while the app still believes it is
	// playing. Any sign of life cancels the check; on fire, hop forward
	// with forcePlay to the next healthy track.

	const RECOVER_AFTER_MS = 2500;
	let recoveryTimer: ReturnType<typeof setTimeout> | null = null;

	function cancelRecovery(): void {
		if (recoveryTimer !== null) {
			clearTimeout(recoveryTimer);
			recoveryTimer = null;
		}
	}

	function scheduleRecovery(cause: 'error' | 'switch'): void {
		cancelRecovery();
		recoveryTimer = setTimeout(() => {
			recoveryTimer = null;
			if (!player) return;
			// engine playing/starting (incl. queued play) or an honest
			// user pause — not the park signature
			if (player.isPlaying() || !isPlaying) return;
			logPlayerEvent('recover', {
				cause,
				from: player.getTrack(),
				index: player.getIndex()
			});
			player.next(null, true, null);
		}, RECOVER_AFTER_MS);
	}

	// ── Media Session setup ────────────────────────────────────────────

	function setupMediaSession(): void {
		if (!('mediaSession' in navigator) || !player) return;

		navigator.mediaSession.setActionHandler('play', doPlay);

		navigator.mediaSession.setActionHandler('pause', doPause);

		navigator.mediaSession.setActionHandler('previoustrack', () => {
			doPrev('mediasession');
		});

		navigator.mediaSession.setActionHandler('nexttrack', () => {
			doNext('mediasession');
		});
	}

	// ── Lifecycle ──────────────────────────────────────────────────────

	onMount(() => {
		void import('@regosen/gapless-5').then(({ Gapless5 }) => {
			player = new Gapless5({
				loadLimit: 2,
				logLevel: 2, // Info
				loop: false,
				shuffle: false,
				shuffleButton: false,
				startingTrack: 0,
				// WebAudio (AudioContext/AudioBufferSourceNode) is suspended by mobile
				// browsers when the screen is off, causing clicks/pops and eventual
				// silence.  The reference demo uses useWebAudio: false for seamless
				// album playback — pure HTML5 <audio> elements are managed by the
				// OS media pipeline and continue playing correctly with screen off.
				useWebAudio: false
			});

			player.onplay = handlePlay;
			player.onpause = handlePause;
			player.onstop = handleStop;
			player.onnext = handleNext;
			player.onprev = handlePrev;
			player.ontimeupdate = handleTimeUpdate;
			player.onfinishedall = handleFinishedAll;

			// Diagnostics hooks: the library's Error/Starting latches are invisible
			// through onplay/onpause alone — record every load/unload/error edge.
			player.onerror = (trackPath, error) => {
				logPlayerEvent('error', { message: String(error), track: trackPath });
				scheduleRecovery('error');
			};
			player.onunload = (trackPath) => {
				logPlayerEvent('unload', { track: trackPath });
			};
			player.onloadstart = (trackPath) => {
				cancelRecovery();
				logPlayerEvent('load-start', { track: trackPath });
			};
			player.onload = (trackPath) => {
				cancelRecovery();
				logPlayerEvent('load', { track: trackPath });
			};
			player.onfinishedtrack = (trackPath) => {
				logPlayerEvent('track-end', { track: trackPath });
			};
			logPlayerEvent('boot', { path: location.pathname });

			startDiagnosticsWatchdog();

			// Replace the no-op defaults with real Gapless5-bound actions
			playerActionsStore.set(actions);

			setupMediaSession();
		});

		return () => {
			if (rafId !== null) cancelAnimationFrame(rafId);
			stopDiagnosticsWatchdog();
			cancelRecovery();
			player?.stop();
			player?.removeAllTracks();
		};
	});

	// Sync Media Session metadata when current track changes
	$effect(() => {
		if (currentTrack) {
			updateMediaSessionMetadata(currentTrack);
		}
	});

	// Park the queue on open and on every track change: the next track
	// becomes the top row of the list, a little air under the head's
	// border. The target is assigned in the scroller's own content space —
	// (row viewport top − scroller viewport top) + scrollTop is the same
	// number whether the drawer is a sliver mid-slide or fully open — so
	// it lands exactly at any box state. How it moves there depends on
	// the trigger: opening the drawer snaps instantly (orientation before
	// the slide reveals it); a track ADVANCE glides — ease-out, ~200ms
	// for one row, capped for far jumps; any other rerun re-asserts the
	// park silently; and the user's own wheel/touch cancels a glide
	// rather than fighting the hand.
	let parkPrevOpen = false;
	let parkPrevIdx = -1;

	/** Scroll-space target for parking the queue: a fresh set starts at
	 * the top (row 1 under the head); otherwise the track after the
	 * playing one — the last track rows itself up. Exactly at the row's
	 * top edge, no sliver of the playing row above; the air under the
	 * head is the head's margin plus the row's own padding, not scroll
	 * math. Returns null when the row element is not rendered (skip the
	 * park entirely). */
	function parkTargetFor(q: HTMLElement, idx: number, trackCount: number): number | null {
		if (idx <= 0) return 0;
		const rows = q.querySelectorAll('ol > li');
		const row = rows[Math.min(idx + 1, trackCount - 1)] as HTMLElement | undefined;
		if (!row) return null;
		const rowTop = row.getBoundingClientRect().top - q.getBoundingClientRect().top + q.scrollTop;
		return Math.max(0, rowTop);
	}

	/** Ease-out scroll glide (one row ≈ 200ms, capped for far jumps) that
	 * the user's own wheel/touch cancels rather than fighting the hand.
	 * Returns the disposer for the effect's cleanup. */
	function glideQueueTo(q: HTMLElement, target: number, from: number): () => void {
		const delta = target - from;
		if (Math.abs(delta) < 1) return () => undefined;

		const dur = Math.min(400, 180 + Math.abs(delta) * 0.25);
		const t0 = performance.now();
		let raf = 0;
		const stop = () => {
			cancelAnimationFrame(raf);
		};
		const step = (now: number) => {
			const t = Math.min(1, (now - t0) / dur);
			q.scrollTop = from + delta * (1 - Math.pow(1 - t, 3)); // ease-out cubic
			if (t < 1) raf = requestAnimationFrame(step);
		};
		raf = requestAnimationFrame(step);
		// svelte/events keeps the listener lifecycle inside Svelte; the returned
		// off-callbacks compose with the scroll-animation cleanup below.
		const offWheel = on(q, 'wheel', stop, { passive: true });
		const offTouch = on(q, 'touchstart', stop, { passive: true });
		return () => {
			cancelAnimationFrame(raf);
			offWheel();
			offTouch();
		};
	}

	$effect(() => {
		const q = scrollEl;
		if (!q || !queueOpen) {
			// closed (or not mounted): the next open must classify as an
			// open, not resume mid-list as an advance
			parkPrevOpen = false;
			parkPrevIdx = currentIndex ?? -1;
			return;
		}
		const idx = currentIndex;
		if (idx == null || idx < 0 || idx >= playlist.length) return;

		const target = parkTargetFor(q, idx, playlist.length);
		if (target === null) return;

		const opened = !parkPrevOpen;
		const advanced = !opened && idx !== parkPrevIdx;
		parkPrevOpen = true;
		parkPrevIdx = idx;

		// instant when opening, on unrelated reruns, and under reduced motion
		if (!advanced || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			q.scrollTop = target;
			return;
		}
		return glideQueueTo(q, target, q.scrollTop);
	});

	// ── UI event handlers ──────────────────────────────────────────────
	/** Click-out dismissal: a pointerdown that lands outside the plate
	 * closes the queue drawer (any pointer, so a tap clears it on touch
	 * too). Inside the plate the event is ignored — the drawer only
	 * yields to hands that were never in it. */
	function handleDocumentPointerdown(event: PointerEvent): void {
		if (!queueOpen) return;
		if (plateEl && event.target instanceof Node && plateEl.contains(event.target)) return;
		queueOpen = false;
	}

	function beginRadio(): void {
		void startRadio(playerStore, $playerActionsStore);
	}

	// Radio entry points: startRadio() from #lib/helpers, invoked from this
	// file's two chrome states — the dock's idle stub (cold player) and the
	// queue-head slot (warm queue, when it isn't already radio). The navbar
	// button and the original in-player "Radio Mode" button went in the
	// dock and IA reworks; one trigger per player state, on every page.
</script>

<svelte:window
	onkeydown={(e: KeyboardEvent) => {
		if (e.key === 'Escape') queueOpen = false;
	}}
	onoffline={() => {
		logPlayerEvent('network', { state: 'offline' });
	}}
	ononline={() => {
		logPlayerEvent('network', { state: 'online' });
	}}
/>

<svelte:document
	onpointerdown={handleDocumentPointerdown}
	onvisibilitychange={() => {
		logPlayerEvent('visibility', { state: document.visibilityState });
	}}
/>

<div class="dock">
	{#if currentTrack}
		<!-- eslint-disable svelte/no-inline-styles --
		     the live progress percentage feeds the gradient via the custom property; the style: directive and setProperty are also flagged, and typed attr() isn't shipped across browsers -->
		<aside
			bind:this={plateEl}
			style="--p: {progress}%"
			class="player"
			class:expanded={queueOpen}
			aria-label="Now playing"
		>
			<div class="queue-slot">
				<div id="player-queue" class="queue" aria-label={isRadio ? 'Radio' : 'Queue'} role="region">
					<p class="q-head cap">
						<span>
							{#if isRadio}
								Radio
							{:else}
								Queue&nbsp;<span class="tnum">
									{(currentIndex ?? 0) + 1} / {playlist.length}
								</span>
							{/if}
						</span>
						{#if !isRadio}
							<button aria-label="Start radio" onclick={beginRadio} type="button">radio</button>
						{/if}
					</p>
					<div bind:this={scrollEl} class="queue-scroll">
						<ol>
							{#each queueRows as row (getAudioUrl(row.track))}
								<li class:past={!row.current && row.i < (currentIndex ?? -1)} class:radio={isRadio}>
									<button
										aria-current={row.current ? 'true' : undefined}
										onclick={() => {
											$playerActionsStore.jumpTo(row.i);
										}}
										type="button"
									>
										{#if !isRadio}
											<span class="no tnum">{row.i + 1}</span>
										{/if}
										<span class="qt">{row.track.name}</span>
										<span class="qx">{row.track.artistName} · {row.track.albumName}</span>
										{#if row.current}
											<span class="cap now">playing</span>
										{:else if row.upcoming}
											<span class="cap next">next up</span>
										{/if}
									</button>
								</li>
							{/each}
						</ol>
					</div>
				</div>
			</div>
			<div class="bar">
				<p class="track">
					<a href={toHref(currentTrack)}>{currentTrack.name}</a>
					<!-- the em dash exists only where the voices share one line:
					     wide punctuation joining track and byline -->
					<span aria-hidden="true" class="sep"> — </span>
					<span class="meta">{currentTrack.artistName} · {currentTrack.albumName}</span>
				</p>

				<span class="time tnum">{timeText}</span>

				<div class="glyphs">
					<button
						class="glyph chev"
						aria-controls="player-queue"
						aria-expanded={queueOpen}
						aria-label={queueOpen ? 'Hide queue' : 'Show queue'}
						onclick={() => (queueOpen = !queueOpen)}
						type="button"
					>
						<svg
							aria-hidden="true"
							fill="none"
							height="16"
							stroke="currentColor"
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="1.8"
							viewBox="0 0 24 24"
							width="16"
						>
							<path d="m6 14 6-6 6 6" />
						</svg>
					</button>
					<button
						class="glyph"
						aria-label="Previous track"
						onclick={() => {
							$playerActionsStore.prev();
						}}
						type="button"
					>
						<svg
							aria-hidden="true"
							fill="none"
							height="16"
							stroke="currentColor"
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="1.8"
							viewBox="0 0 24 24"
							width="16"
						>
							<path d="m13 6-5 6 5 6M19 6l-5 6 5 6" />
						</svg>
					</button>
					<button
						class="glyph play"
						aria-label={isPlaying ? 'Pause' : 'Play'}
						onclick={() => {
							$playerActionsStore.togglePlay();
						}}
						type="button"
					>
						{#if isPlaying}
							<svg
								aria-hidden="true"
								fill="currentColor"
								height="14"
								viewBox="0 0 24 24"
								width="14"
							>
								<path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z" />
							</svg>
						{:else}
							<svg
								aria-hidden="true"
								fill="currentColor"
								height="14"
								viewBox="0 0 24 24"
								width="14"
							>
								<path d="M8 5.4v13.2L19.5 12z" />
							</svg>
						{/if}
					</button>
					<button
						class="glyph"
						aria-label="Next track"
						onclick={() => {
							$playerActionsStore.next();
						}}
						type="button"
					>
						<svg
							aria-hidden="true"
							fill="none"
							height="16"
							stroke="currentColor"
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="1.8"
							viewBox="0 0 24 24"
							width="16"
						>
							<path d="m11 6 5 6-5 6M5 6l5 6-5 6" />
						</svg>
					</button>
				</div>
			</div>
		</aside>
		<!-- eslint-enable svelte/no-inline-styles -->
	{:else}
		<button class="stub" class:busy={$playerStore.isLoading} onclick={beginRadio} type="button">
			<span class="word">Listen to the radio</span>
			<span class="play glyph" aria-hidden="true">
				<svg aria-hidden="true" fill="currentColor" height="14" viewBox="0 0 24 24" width="14">
					<path d="M8 5.4v13.2L19.5 12z" />
				</svg>
			</span>
		</button>
	{/if}
</div>

<style>
	/* ── floating dock: the pill — and in its seat, the idle radio stub ── */
	.dock {
		position: fixed;
		z-index: 10;
		bottom: calc(1rem + env(safe-area-inset-bottom));
		inset-inline: 0;
		margin-inline: auto;
		width: min(calc(100% - 1.5rem), 34rem);
	}

	/* The pill is the whole player: collapsed it is the familiar capsule;
	 * expanded it grows upward into a plate with the queue riding inside
	 * and the bar row holding the capsule bottom in place. */

	/* ── idle stub — the dock's cold state ──
	 * nothing playing, the dock is not empty: a quiet capsule sits in the
	 * pill's own seat — a serif "Listen to the radio" and, after it, the
	 * pill's play button. Tapping it starts a radio session and the stub
	 * hands its place to the real pill.
	 * Same glass family (radius/bar tint/blur/border), no queue slot. */
	.stub {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		width: fit-content;
		margin-inline: auto;
		/* left breathes longer, right hugs the glyph — the pill's own
		 * bar padding mirrors this (1.1rem cap side) */
		padding: 0.4rem 0.4rem 0.4rem 1.1rem;
		background: rgb(19 20 27 / 0.93);
		backdrop-filter: blur(18px);
		border: 1px solid rgb(236 233 244 / 0.24);
		/* the pill's capsule radius */
		border-radius: 2.16rem;
		box-shadow: 0 12px 32px rgb(0 0 0 / 0.5);
	}

	/* the serif word rides the pill's track voice; ink at rest — hovering
	 * anywhere on the capsule brightens word and glyph in violet */
	.stub .word {
		font-family: 'Instrument Serif', Georgia, serif;
		font-style: italic;
		font-size: 1.15rem;
		line-height: 1.2;
		color: var(--ink);
	}

	.stub:hover .word {
		color: var(--violet-hi);
	}

	.stub:hover .glyph.play {
		background: var(--violet-hi);
	}

	/* cold-cache fetch in flight: the trigger rests quietly dim */
	.stub.busy {
		opacity: 0.6;
	}

	.player {
		display: flex;
		flex-direction: column;
		background: rgb(19 20 27 / 0.93);
		backdrop-filter: blur(18px);
		border: 1px solid rgb(236 233 244 / 0.24);
		/* one radius for every corner and every state — the bar half-height
		 * (2.16rem = (48px glyph + 2 × .6rem padding + 2px border) / 2):
		 * collapsed it is the capsule curve itself, expanded it matches the
		 * plate's bottom, and because no value ever changes, no corner
		 * morphs while the drawer slides */
		border-radius: 2.16rem;
		box-shadow: 0 12px 32px rgb(0 0 0 / 0.5);
	}

	.bar {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.7rem;
		padding: 0.6rem 0.7rem 0.6rem 1.1rem;
	}

	/* the chord line: real playback progress, not a decorative gradient —
	 * drawn on the bar's top edge, i.e. the queue seam when expanded */
	/* progress: the plate's BOTTOM border is the indicator. Anchored to
	 * the plate itself — not the bar's top edge — it reads at the same
	 * place collapsed and expanded; the old seam chord jumped when the
	 * queue opened because its anchor moved with the state. The plate's
	 * ends are curves, so the chord spans between the 2.16rem arcs and
	 * terminates at the tangents. */
	.player::after {
		content: '';
		position: absolute;
		bottom: -1px;
		left: 2.16rem;
		right: 2.16rem;
		height: 1px;
		/* the fill chord is a playback meter on the (non-clickable) plate:
		 * ink ahead, faint ink behind — violet stays clickable-only */
		background: linear-gradient(
			to right,
			var(--ink) var(--p, 0%),
			rgba(236, 233, 244, 0.22) var(--p, 0%)
		);
	}

	/* below wide the track block reads as two stacked voices — the serif
	 * title line and the dim byline under it — each truncating on its own;
	 * at 64em the voices join the single wide-screen line and the em dash
	 * rides back in between them */
	.player .track {
		flex: 1;
		min-width: 0;
		font-family: 'Instrument Serif', Georgia, serif;
		font-style: italic;
		font-size: 1.15rem;
		line-height: 1.2;
	}

	.player .track a {
		display: block;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.player .track .sep {
		display: none;
	}

	.player .track .meta {
		display: block;
		font-family: 'Space Grotesk', system-ui, sans-serif;
		font-style: normal;
		font-weight: 300;
		font-size: 0.85rem;
		line-height: 1.25;
		color: var(--dim);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* the position / duration readout is a medium+ voice — on a phone
	 * the chord on the plate's bottom edge already tracks playback time,
	 * and the row's horizontal room belongs to the track's names */
	.player .time {
		color: var(--dim);
		font-weight: 300;
		flex: none;
		font-variant-numeric: tabular-nums lining-nums;
		display: none;
	}

	.player .glyphs {
		display: flex;
		align-items: center;
		gap: 0.15rem;
		flex: none;
	}

	.glyph {
		width: 42px;
		height: 42px;
		display: grid;
		place-items: center;
		/* transport glyphs are clickable: mothwing's uniform violet at rest,
		   brighter on hover (global) */
		border-radius: 50%;
	}

	.glyph.play {
		width: 48px;
		height: 48px;
		background: var(--violet);
		color: var(--bg);
	}

	.glyph.chev svg {
		transition: transform 0.18s ease;
	}

	.glyph.chev[aria-expanded='true'] svg {
		transform: rotate(180deg);
	}

	.glyph.play:hover {
		background: var(--violet-hi);
		color: var(--bg);
	}

	/* ── queue region: an in-flow section of the expanded plate ──
	 * the drawer slides up out of the pill: grid 0fr ↔ 1fr animates the
	 * region's real height (content of any length, no max-height wait),
	 * the clip keeps it growing out of the seam, and the bar row — the
	 * pill the user already knows — never moves or reshapes */
	.queue-slot {
		display: grid;
		grid-template-rows: 0fr;
		transition: grid-template-rows 0.18s cubic-bezier(0.33, 1, 0.68, 1);
	}

	.player.expanded .queue-slot {
		grid-template-rows: 1fr;
	}

	.queue-slot .queue {
		min-height: 0;
		/* out of tab order while collapsed; the delay keeps it visible
		 * through the close slide, then hides it */
		visibility: hidden;
		transition: visibility 0s linear 0.18s;
	}

	.player.expanded .queue-slot .queue {
		visibility: visible;
		transition-delay: 0s;
	}

	.queue {
		display: flex;
		flex-direction: column;
		max-height: min(20rem, 46vh);
		/* clips the drawer mid-slide; the head stays pinned above the port */
		overflow: hidden;
		/* spacing lives on the head/list, not here: under the 0fr slide the
		 * grid item is clamped by min-height: 0, but padding and border live
		 * outside that clamp — 18px of padding kept the collapsed pill ~20px
		 * too tall, flattening its capsule ends into a ledge */
		border-bottom: 1px solid var(--hair);
	}

	.queue-scroll {
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		overflow-x: hidden;
		overscroll-behavior: contain;
		/* browser chrome in the Mothwing voice — a dim thumb on glass */
		scrollbar-width: thin;
		scrollbar-color: rgb(236 233 244 / 0.3) transparent;
		/* the scrollport starts below the fixed head, inside the straight
		 * glass — the scrollbar and its arrow buttons never cross the plate's
		 * top curve */
	}

	.q-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		padding: 0.75rem 1rem 0.45rem 1.1rem;
		color: var(--dim);
		border-bottom: 1px solid var(--hair);
		/* the park lands the next row's top edge at the port top, so this
		 * margin is all the air between the head's border and its number */
		margin-bottom: 0.5rem;
	}

	/* the queue head's radio link: the way in from an album's queue, in the
	 * uniform violet button grammar. One inset, not two: the head's right
	 * edge already reads the rows' 1rem inset, so the link's own padding
	 * stops at its text's left — the label ends flush with the rows'
	 * badge edge (the row's own 1rem inset) below it */
	.q-head > button {
		padding: 0.3rem 0 0.3rem 0.55rem;
	}

	.queue ol {
		list-style: none;
		padding: 0 0 0.4rem;
	}

	.queue li button {
		display: grid;
		/* minmax(0, 1fr): plain 1fr floors the second column at min-content,
		 * fighting the ellipsis and leaking a horizontal scrollbar */
		grid-template-columns: 1.7rem minmax(0, 1fr) auto;
		column-gap: 0.55rem;
		align-items: baseline;
		width: 100%;
		min-height: 44px;
		text-align: left;
		padding: 0.35rem 1rem 0.35rem 0.8rem;
		border-radius: 0.55rem;
		/* clickable row: mothwing's uniform violet at rest, brighter-violet
		   on hover (global); the number/excerpt keep their dim voices */
	}

	.queue li .no {
		grid-row: span 2;
		align-self: center;
		color: var(--dim);
		font-weight: 300;
		font-size: 0.85rem;
	}

	/* radio rows drop the set number — an evergreen sample has no honest
	 * ordinal — so the title reads from the row's own left inset, and the
	 * right-edge badges land on the two-column grid's second track */
	.queue li.radio button {
		grid-template-columns: minmax(0, 1fr) auto;
	}

	.queue li.radio .qt,
	.queue li.radio .qx {
		grid-column: 1;
	}

	.queue li.radio .now,
	.queue li.radio .next {
		grid-column: 2;
	}

	.queue li .qt {
		display: block;
		grid-column: 2;
		line-height: 1.3;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.queue li .qx {
		display: block;
		grid-column: 2;
		font-weight: 300;
		font-size: 0.8rem;
		color: var(--dim);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* the playing row states its place by text alone — a dim caps badge
	   at the title line's end, matching the album tracklists' quiet rows */
	.queue li .now {
		grid-column: 3;
		grid-row: 1;
		align-self: center;
		color: var(--dim);
		white-space: nowrap;
		padding-left: 0.7rem;
	}

	/* the row that follows: same shelf on the title line, quiet dim caps */
	.queue li .next {
		grid-column: 3;
		grid-row: 1;
		align-self: center;
		color: var(--dim);
		white-space: nowrap;
		padding-left: 0.7rem;
	}

	/* already-played rows keep their place in the set, quietly — dim at
	   rest only, so the global hover still brightens them */
	.queue li.past button:not(:hover) .qt {
		color: var(--dim);
	}

	@media (prefers-reduced-motion: reduce) {
		.queue-slot,
		.queue,
		.player {
			transition: none;
		}

		.glyph.chev svg {
			transition: none;
		}
	}

	@media (min-width: 48em) {
		.dock {
			/* the 44rem medium shell column: the dock reaches as far as content */
			width: min(calc(100% - 3rem), 44rem);
		}

		/* the time readout takes its seat back at medium+ */
		.player .time {
			display: block;
		}
	}

	@media (min-width: 64em) {
		.dock {
			width: min(calc(100% - 5rem), 60rem);
			bottom: calc(1.4rem + env(safe-area-inset-bottom));
		}

		/* the wide bar: title + dash + byline share one ellipsizing line */
		.player .track {
			font-size: 1.3rem;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}

		.player .track a,
		.player .track .sep,
		.player .track .meta {
			display: inline;
		}

		.player .track .meta {
			font-size: 1em;
			line-height: inherit;
		}
	}
</style>
