import type { Track } from '@fauxfetus/data-generator';

const APP_ICON_ARTWORK: MediaImage[] = [
	{ sizes: '192x192', src: '/icons/icon-192x192.png', type: 'image/png' },
	{ sizes: '512x512', src: '/icons/icon-512x512.png', type: 'image/png' }
];

export function updateMediaSessionMetadata(track: Track): void {
	if (!('mediaSession' in navigator)) return;

	navigator.mediaSession.metadata = new MediaMetadata({
		album: track.albumName,
		artist: track.artistName,
		artwork: APP_ICON_ARTWORK,
		title: track.name
	});
}

export function updateMediaSessionPlaybackState(isPlaying: boolean): void {
	if (!('mediaSession' in navigator)) return;

	navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
}
