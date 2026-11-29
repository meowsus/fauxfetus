import { readCatalog } from '#lib/helpers/catalog.js';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const entries = async () => {
	const catalog = await readCatalog();

	return catalog.compilations.map((compilation) => ({ compSlug: compilation.slug }));
};

export const load: PageServerLoad = async ({ params }) => {
	const { compSlug } = params;

	const catalog = await readCatalog();

	const compilation = catalog.compilations.find((release) => release.slug === compSlug);

	if (!compilation) throw error(404, 'Compilation not found');

	return {
		compilation: {
			artists: compilation.artists,
			kind: compilation.kind,
			name: compilation.name,
			slug: compilation.slug,
			tracks: compilation.tracks.map((track) => ({
				albumName: track.albumName,
				albumSlug: track.albumSlug,
				artistName: track.artistName,
				artistSlug: track.artistSlug,
				audioUrl: track.audioUrl,
				isCompilation: track.isCompilation,
				name: track.name,
				number: track.number,
				slug: track.slug
			}))
		}
	};
};
