import { readCatalog } from '#lib/helpers/catalog.js';
import { readTrackMetadata } from '#lib/helpers/track-metadata.js';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const entries = async () => {
	const entries: { compSlug: string; trackSlug: string }[] = [];

	const catalog = await readCatalog();

	for (const compilation of catalog.compilations) {
		for (const track of compilation.tracks) {
			entries.push({ compSlug: compilation.slug, trackSlug: track.slug });
		}
	}

	return entries;
};

export const load: PageServerLoad = async ({ params }) => {
	const { compSlug, trackSlug } = params;

	const catalog = await readCatalog();

	const compilation = catalog.compilations.find((release) => release.slug === compSlug);

	if (!compilation) throw error(404, 'Compilation not found');

	const fullTrack = compilation.tracks.find((track) => track.slug === trackSlug);

	if (fullTrack === undefined) throw error(404, 'Track not found');

	const trackIndex = compilation.tracks.indexOf(fullTrack);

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
	// by audioUrl — same discipline as the album track page.
	const metadata = await readTrackMetadata(fullTrack.audioUrl);

	return { metadata, playlist: compilation.tracks, startIndex: trackIndex, track };
};
