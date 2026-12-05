import type { Track } from '@fauxfetus/data-generator';
import type { Writable } from 'svelte/store';
import { get } from 'svelte/store';
import type { PlayerActions, PlayerState } from '../context/player';

export const RADIO_PLAYLIST_SIZE = 49;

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
		try {
			const response = await fetch('/data/tracks.json');
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const tracks = (await response.json()) as Track[];
			playerStore.update((state) => ({ ...state, allTracks: tracks }));
		} catch (err) {
			console.error('Radio failed to start:', err);
			return;
		} finally {
			playerStore.update((state) => ({ ...state, isLoading: false }));
		}
	}

	actions.loadPlaylist(sampleRadioPlaylist(get(playerStore).allTracks, RADIO_PLAYLIST_SIZE), 0, {
		isRadio: true
	});
}
