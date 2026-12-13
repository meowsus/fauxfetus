import type { Track } from '@fauxfetus/data-generator';
import type { Gapless5 } from '@regosen/gapless-5';
import type { SvelteMap } from 'svelte/reactivity';
import type { Writable } from 'svelte/store';
import { get } from 'svelte/store';
import type { PlayerActions, PlayerState } from '../context/player';
import { logPlayerEvent } from './player-diagnostics';

export const RADIO_PLAYLIST_SIZE = 49;

/** Evergreen radio top-up threshold: when fewer than this many tracks lie
 * ahead of the playing one, the Player appends a fresh sample so an active
 * radio session never reaches a playlist boundary (and the queue drawer's
 * 'next up' row always has a successor). */
export const RADIO_TOPUP_KEEP_AHEAD = 3;

/** Build the audio URL for a track — the path Gapless5 uses. */
export function getAudioUrl(track: Track): string {
	return `/audio/${track.audioUrl}`;
}

/** Loudness gain for a track, as the linear factor Gapless5's per-source
 * source gain expects (0..1, attenuation-only by construction — the
 * generator measures integrated LUFS and assigns negative gains for
 * tracks above the ceiling). Missing gain — legacy pre-measurement JSON
 * or a track at/below the ceiling — plays at unity. */
export function getAudioGain(track: Track | undefined): number {
	const gainDb = track?.gain;
	if (gainDb === undefined || gainDb >= 0) return 1;
	return Math.pow(10, gainDb / 20);
}

export function shuffle<T>(arr: T[]): T[] {
	for (let i = arr.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		const pickI = arr[i];
		const pickJ = arr[j];
		if (pickI === undefined || pickJ === undefined) continue;
		arr[i] = pickJ;
		arr[j] = pickI;
	}
	return arr;
}

/**
 * Sample a radio playlist that gives soft preference to prolific artists
 * without drowning out artists with small catalogs.
 *
 * Algorithm:
 * 1. Weight each track by `1 / trackCount^0.75`. A 1-track artist's track
 *    has weight 1, a 36-track artist's tracks have weight ~1/15, a
 *    198-track artist's tracks have weight ~1/43.
 * 2. Sample `maxTracks` tracks with weighted random.
 * 3. Apply a defensive cap of 5 slots per artist so a single prolific
 *    artist can never dominate one session.
 * 4. Never return the same `audioUrl` twice — compilation tracks that
 *    appear under multiple artists in the catalog still count as one
 *    playable item.
 *
 * Why sub-linear (0.75) instead of 1/c?
 * - The previous "equal per artist" approach gave 1-track artists ~53%
 *   appear rate — too dominant.
 * - The original random approach gave 1-track artists ~1.5% — too rare.
 * - 1/c^0.75 lands 1-track artists at ~21%, mid-size at ~35-45%, and
 *   100+ track artists at ~55%, which is a smoother, more "musical"
 *   gradient that respects catalog depth without silencing outliers.
 */
export function sampleRadioPlaylist<T extends { artistSlug: string; audioUrl: string }>(
	tracks: T[],
	maxTracks: number = RADIO_PLAYLIST_SIZE
): T[] {
	const trackCountByArtist = new Map<string, number>();
	for (const track of tracks) {
		trackCountByArtist.set(track.artistSlug, (trackCountByArtist.get(track.artistSlug) ?? 0) + 1);
	}

	const weightByIndex = tracks.map((track) => {
		// Every track's artist was counted in the loop above, so the `?? 1`
		// can never fire — it only satisfies `noUncheckedIndexedAccess`.
		const count = trackCountByArtist.get(track.artistSlug) ?? 1;
		return { track, weight: 1 / Math.pow(count, 0.75) };
	});

	const PER_ARTIST_CAP = 5;
	const slotsByArtist = new Map<string, number>();
	const usedAudioUrls = new Set<string>();
	const playlist: T[] = [];

	/** Available weight left in `weightByIndex` after the used/cap filters. */
	const availableWeightOf = (): number => {
		let availableWeight = 0;
		for (const { track, weight } of weightByIndex) {
			if (usedAudioUrls.has(track.audioUrl)) continue;
			const artist = track.artistSlug;
			if ((slotsByArtist.get(artist) ?? 0) >= PER_ARTIST_CAP) continue;
			availableWeight += weight;
		}
		return availableWeight;
	};

	/** Draw one weighted-random track and record it in the slot/used state. */
	const drawOne = (): boolean => {
		let r = Math.random() * availableWeightOf();
		for (const { track, weight } of weightByIndex) {
			if (usedAudioUrls.has(track.audioUrl)) continue;
			const artist = track.artistSlug;
			if ((slotsByArtist.get(artist) ?? 0) >= PER_ARTIST_CAP) continue;
			r -= weight;
			if (r <= 0) {
				playlist.push(track);
				usedAudioUrls.add(track.audioUrl);
				slotsByArtist.set(artist, (slotsByArtist.get(artist) ?? 0) + 1);
				return true;
			}
		}
		return false;
	};

	for (let i = 0; i < maxTracks; i++) {
		if (availableWeightOf() === 0) break;
		if (!drawOne()) break;
	}

	return playlist;
}

/** Fresh sample for the evergreen radio top-up: dedupe against the audio
 * URLs this session has already queued or played (the track map's keys),
 * falling back to the whole catalog should that exclusion ever drain the
 * pool. Returns [] when nothing new remains to sample. */
function sampleRadioTopUp<T extends { artistSlug: string; audioUrl: string }>(
	allTracks: T[],
	usedUrls: Iterable<string>
): T[] {
	const used = new Set(usedUrls);
	const pool = allTracks.filter((track) => !used.has(track.audioUrl));
	return sampleRadioPlaylist(pool.length > 0 ? pool : allTracks, RADIO_PLAYLIST_SIZE);
}

/** Evergreen radio: as the listener draws near the end of the rolling
 * playlist, append a fresh sample so playback never reaches a playlist
 * boundary — handleFinishedAll stays a pathological backstop. Appends
 * only, so a playing index never shifts under a skip; the store, the
 * track map, and gapless's track list grow in lockstep, and the map's
 * keys double as this session's already-queued URLs so the fresh sample
 * never repeats the session. The store and player are passed explicitly
 * (same rule as startRadio): context APIs are init-only, this runs from
 * event handlers. The caller guards a loaded engine. */
export function topUpRadioIfNearEnd(
	playerStore: Writable<PlayerState>,
	player: Gapless5,
	trackMap: SvelteMap<string, Track>
): void {
	const { allTracks, currentTrackIndex, isRadio, playlist } = get(playerStore);
	if (!isRadio || currentTrackIndex == null || allTracks.length === 0) return;
	if (playlist.length - 1 - currentTrackIndex >= RADIO_TOPUP_KEEP_AHEAD) return;

	const fresh = sampleRadioTopUp(allTracks, trackMap.keys());
	for (const track of fresh) {
		const url = getAudioUrl(track);
		trackMap.set(url, track);
		player.addTrack(url, getAudioGain(track));
	}
	logPlayerEvent('radio-topup', { appended: fresh.length, total: playlist.length + fresh.length });
	playerStore.update((state) => ({ ...state, playlist: [...state.playlist, ...fresh] }));
}

/** The queue drawer's row list: album queues show every entry with the
 * playing row marked in place; radio reslices to just the playing track
 * and the one after it — a 49-row sample list is machinery the listener
 * never chose, and the evergreen buffer has no honest count for a head.
 * The badge state rides ON the row objects on purpose: compiled each-item
 * closures snapshot bare `{const}` comparisons at key-block creation, so
 * a reused row's DOM never recomputes them; a fresh row object per derived
 * run re-points the keyed row and its DOM updates. (Same mechanics keep
 * the album queue's playing badge true on advance, not just the radio
 * reslice.) */
export function queueDrawerRows(
	playlist: Track[],
	currentIndex: number | null,
	isRadio: boolean
): { current: boolean; i: number; track: Track; upcoming: boolean }[] {
	const mark = (track: Track, i: number) => ({
		current: i === currentIndex,
		i,
		track,
		upcoming: i === (currentIndex ?? -1) + 1
	});
	if (!isRadio) return playlist.map(mark);
	if (currentIndex == null) return [];
	const now = playlist[currentIndex];
	const up = playlist[currentIndex + 1];
	return [...(now ? [mark(now, currentIndex)] : []), ...(up ? [mark(up, currentIndex + 1)] : [])];
}

/**
 * Start Radio Mode from anywhere (the player's idle dock stub and the
 * queue-head slot are the built-in triggers since the dock rework). No-ops
 * while a radio session is
 * actively playing or a cold-cache fetch is still loading — a paused or
 * idle radio session re-samples; otherwise samples a fresh playlist from
 * the client-side track cache — fetching /data/tracks.json once when the
 * cache is cold — and hands it to the Gapless5-backed actions.
 *
 * The store and actions are passed explicitly rather than read from
 * context inside this helper: Svelte context APIs may only be called
 * during component initialisation, and this runs from event handlers.
 *
 * `allTracks` is only ever populated by this function (layout starts it
 * empty and nothing else writes it), so length > 0 reliably means "the
 * full catalog is cached".
 */
export async function startRadio(
	playerStore: Writable<PlayerState>,
	actions: PlayerActions
): Promise<void> {
	const { allTracks, isLoading, isPlaying, isRadio } = get(playerStore);
	// active playback (or an in-flight cold-cache fetch) is protected; a
	// paused/idle radio session re-samples so a dead session is escapable
	if ((isRadio && isPlaying) || isLoading) return;

	if (allTracks.length === 0) {
		playerStore.update((state) => ({ ...state, isLoading: true }));
		const fetchStartedAt = performance.now();
		try {
			const response = await fetch('/data/tracks.json');
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const tracks = (await response.json()) as Track[];
			playerStore.update((state) => ({ ...state, allTracks: tracks }));
			// cold-cache radio cold-start: the fetch is the whole wait the
			// listener sees (the sample + playlist swap are synchronous)
			logPlayerEvent('radio-fetch', {
				count: tracks.length,
				ms: Math.round(performance.now() - fetchStartedAt)
			});
		} catch (err) {
			console.error('Radio failed to start:', err);
			logPlayerEvent('radio-fetch-failed', {
				message: err instanceof Error ? err.message : String(err)
			});
			return;
		} finally {
			playerStore.update((state) => ({ ...state, isLoading: false }));
		}
	}

	actions.loadPlaylist(sampleRadioPlaylist(get(playerStore).allTracks, RADIO_PLAYLIST_SIZE), 0, {
		isRadio: true
	});
}
