import { readCatalog } from '#lib/helpers/catalog.js';
import { readTrackMetadata } from '#lib/helpers/track-metadata.js';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const entries = async () => {
	const entries: { artistSlug: string; albumSlug: string; trackSlug: string }[] = [];

	const catalog = await readCatalog();

	for (const artist of catalog.artists) {
		for (const album of artist.albums) {
			for (const track of album.tracks) {
				entries.push({ albumSlug: album.slug, artistSlug: artist.slug, trackSlug: track.slug });
			}
		}
	}

	return entries;
};

export const load: PageServerLoad = async ({ params }) => {
	const { albumSlug, artistSlug, trackSlug } = params;

	const catalog = await readCatalog();

	const artist = catalog.artists.find((artist) => artist.slug === artistSlug);

	if (!artist) throw error(404, 'Artist not found');

	const album = artist.albums.find((album) => album.slug === albumSlug);

	if (!album) throw error(404, 'Album not found');

	const fullTrack = album.tracks.find((track) => track.slug === trackSlug);

	if (fullTrack === undefined) throw error(404, 'Track not found');

	const trackIndex = album.tracks.indexOf(fullTrack);

	const track = {
		albumName: fullTrack.albumName,
		albumSlug: fullTrack.albumSlug,
		artistName: fullTrack.artistName,
		artistSlug: fullTrack.artistSlug,
		audioUrl: fullTrack.audioUrl,
		isCompilation: fullTrack.isCompilation,
		name: fullTrack.name,
		number: fullTrack.number,
		slug: fullTrack.slug
	};

	// Metadata lives in a separate sidecar (track-metadata.json) keyed
	// by audioUrl. Catalog.json no longer carries it — the playlist
	// rows don't render metadata, and only this page's <MetadataTable>
	// needs it. Passing audioUrl to the page (rather than looking up
	// the metadata here) would also work, but the lookup is O(1) and
	// avoids leaking the sidecar shape to the client-side component.
	const metadata = await readTrackMetadata(fullTrack.audioUrl);

	return { metadata, playlist: album.tracks, startIndex: trackIndex, track };
};
