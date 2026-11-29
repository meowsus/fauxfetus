import type { Track } from '@fauxfetus/data-generator';
import { createContext } from 'svelte';
import type { Writable } from 'svelte/store';

export interface PlayerState {
	isLoading: boolean;
	isPlaying: boolean;
	isRadio: boolean;

	allTracks: Track[];
	playlist: Track[];

	currentTrackIndex: number | null;
}

/**
 * Imperative actions that bridge the Svelte UI with the Gapless5 audio engine.
 * Initialized with no-op defaults in the layout; replaced with real
 * Gapless5-bound actions once the Player component creates the engine on mount.
 */
export interface PlayerActions {
	/** Replace playlist with new tracks and start from the given index. */
	loadPlaylist: (tracks: Track[], startIndex: number, options?: { isRadio?: boolean }) => void;

	play: () => void;
	pause: () => void;
	togglePlay: () => void;
	prev: () => void;
	next: () => void;
	/** Start playback at an index within the current playlist (queue click). */
	jumpTo: (index: number) => void;
}

/** No-op defaults so components can safely call actions before Gapless5 initializes. */
export const defaultPlayerActions: PlayerActions = {
	jumpTo: () => undefined,
	loadPlaylist: () => undefined,
	next: () => undefined,
	pause: () => undefined,
	play: () => undefined,
	prev: () => undefined,
	togglePlay: () => undefined
};

export const [getPlayerContext, setPlayerContext] = createContext<Writable<PlayerState>>();
export const [getPlayerActions, setPlayerActions] = createContext<Writable<PlayerActions>>();
