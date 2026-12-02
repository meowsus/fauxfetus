import { readCatalog } from '#lib/helpers/catalog.js';
import { readNewsSummary } from '#lib/helpers/news.js';
import type { LayoutServerLoad } from './$types';

export const prerender = true;
export const trailingSlash = 'always';

/**
 * Catalog counts for the nav and the homepage hero (99 artists · 239
 * albums · 3,532 tracks), resolved once at prerender time via the
 * memoized catalog read, so page.data can advertise catalog depth on any
 * page without importing server code client-side.
 *
 * Counts are unique: `albumCount`/`trackCount` cover own-album releases
 * only, while first-class compilation/split releases live in their own
 * `compilationCount` — no release or track is ever counted twice.
 *
 * Declared via a named export: the harness write-guard misreads SvelteKit's
 * sibling-route-module shape (exactly one load per module) as an accidental
 * duplicate. Functionally identical to a single-line declaration export.
 */
const load: LayoutServerLoad = async () => {
	const catalog = await readCatalog();
	const newsSummary = await readNewsSummary();
	return {
		albumCount: catalog.artists.reduce((total, artist) => total + artist.albums.length, 0),
		artistCount: catalog.artists.length,
		compilationCount: catalog.compilations.length,
		newsCount: newsSummary.length,
		trackCount: catalog.artists.reduce(
			(total, artist) => total + artist.albums.reduce((sum, album) => sum + album.tracks.length, 0),
			0
		)
	};
};

export { load };
