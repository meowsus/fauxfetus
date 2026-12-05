import { readCatalog } from '#lib/helpers/catalog.js';
import { readRecommendations } from '#lib/helpers/recommendations.js';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const entries = async () => {
	const catalog = await readCatalog();

	return catalog.artists.map((artist) => ({
		artistSlug: artist.slug
	}));
};

export const load: PageServerLoad = async ({ params }) => {
	const { artistSlug } = params;

	const [catalog, recommendations] = await Promise.all([readCatalog(), readRecommendations()]);
	const fullArtist = catalog.artists.find((artist) => artist.slug === artistSlug);

	if (!fullArtist) {
		throw error(404, 'Artist not found');
	}

	// Resolve recommended slugs to display names. Drop any that aren't in
	// the catalog (defensive — recommendations.json could in theory name
	// a stale slug after a rename).
	const releaseBySlug = new Map(catalog.compilations.map((release) => [release.slug, release]));
	const infoBySlug = new Map(
		catalog.artists.map((a) => [a.slug, { albumCount: a.albums.length, name: a.name }])
	);

	// Comp/split placements resolve against their release record. The
	// row fact — and the mast's placement figure — is the ARTIST's own
	// track count on that release, so the body's placement rows sum to
	// the header's track figure (never the release's full tracklist).
	const placementSlices = fullArtist.appearsOn.map((listing) => {
		const perLoad = releaseBySlug.get(listing.slug);
		return {
			kind: listing.kind,
			name: listing.name,
			slug: listing.slug,
			trackCount:
				perLoad?.tracks.filter((track) => track.artistSlug === fullArtist.slug).length ?? 0
		};
	});

	const artist = {
		albums: fullArtist.albums.map((album) => ({
			artistSlug: album.artistSlug,
			name: album.name,
			slug: album.slug,
			trackCount: album.tracks.length
		})),
		appearsOn: placementSlices,
		// The performer's own track count across those comp/split
		// placements — the "2 Tracks" half of the mast stat line's track
		// figure.
		name: fullArtist.name,
		placementTrackCount: placementSlices.reduce((sum, row) => sum + row.trackCount, 0),
		slug: fullArtist.slug
	};

	const recommendedArtists = (recommendations[artistSlug] ?? [])
		.map((slug) => {
			const info = infoBySlug.get(slug);
			return info ? { albumCount: info.albumCount, name: info.name, slug } : null;
		})
		.filter((entry): entry is { slug: string; name: string; albumCount: number } => entry !== null);

	return { artist, recommendedArtists };
};
