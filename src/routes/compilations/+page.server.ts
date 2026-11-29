import { readCatalog } from '#lib/helpers/catalog.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const catalog = await readCatalog();

	const compilations = catalog.compilations.map((compilation) => ({
		artistCount: compilation.artists.length,
		kind: compilation.kind,
		name: compilation.name,
		slug: compilation.slug,
		trackCount: compilation.tracks.length
	}));

	return {
		compilations,
		releaseCount: compilations.length,
		trackCount: compilations.reduce((total, release) => total + release.trackCount, 0)
	};
};
