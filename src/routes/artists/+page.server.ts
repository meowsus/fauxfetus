import { readCatalog } from '#lib/helpers/catalog.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const catalog = await readCatalog();

	const artists = catalog.artists.map((artist) => ({
		albumCount: artist.albums.length,
		name: artist.name,
		slug: artist.slug
	}));
	return { artists, compilationCount: catalog.compilations.length };
};
