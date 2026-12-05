import { readCatalog } from '#lib/helpers/catalog.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const catalog = await readCatalog();

	// The per-artist row count is the artist page's own item count:
	// own albums plus comp/split placements — exactly the entries the
	// artist detail page displays.
	const artists = catalog.artists.map((artist) => ({
		itemCount: artist.albums.length + artist.appearsOn.length,
		name: artist.name,
		slug: artist.slug
	}));
	return { artists };
};
