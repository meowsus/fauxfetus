import { readNewsPost, readNewsSummary } from '#lib/helpers/news.js';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const entries = async () => {
	const posts = await readNewsSummary();
	return posts.map((post) => ({
		slug: post.slug
	}));
};

export const load: PageServerLoad = async ({ params }) => {
	const post = await readNewsPost(params.slug);

	if (!post) {
		throw error(404, 'News post not found');
	}

	// The post's music groups flattened into Ledger rows: the mentioning
	// artist fronts their own-album riders; a first-class release stands
	// as its own anonymous row. Keys bind rows to their frontmatter
	// entry — the same artist can surface in several entries of one post.
	// map-then-flat across statements: the two row shapes are
	// heterogeneous, so a chained flatMap can't infer its element type.
	const mentionRowGroups = post.music.map((group, gi) =>
		'artistSlug' in group
			? [
					{
						href: group.artistHref,
						key: `mention-${gi}`,
						name: group.artistName,
						riders: group.albums.map((album) => ({
							href: album.href,
							name: album.name,
							trackCount: album.trackCount
						}))
					}
				]
			: group.releases.map((release, ri) => ({
					href: release.href,
					key: `mention-${gi}-${ri}`,
					kind: release.kind,
					name: release.name,
					trackCount: release.trackCount
				}))
	);
	const mentionRows = mentionRowGroups.flat();

	return { mentionRows, post };
};
