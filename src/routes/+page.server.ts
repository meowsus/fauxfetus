import { getRecentPosts, getRecentReleaseGroups, readNewsSummary } from '#lib/helpers/news.js';
import type { PageServerLoad } from './$types';

/**
 * The homepage is now a "what's new" surface fed by the news directory
 * (content/news/*.md; see #lib/helpers/news.ts):
 * releases listed in post frontmatter drive "Recently added" — reshaped
 * here into Ledger's release/artist-row union — and the newest posts
 * appear as a teaser pointing at /news/ for the full ramblings.
 */
export const load: PageServerLoad = async () => {
	const posts = await readNewsSummary();

	return {
		recentGroups: getRecentReleaseGroups(posts).map((group) => ({
			date: group.date,
			href: group.href,
			rows: group.items.map((item) => {
				if ('kind' in item) {
					// first-class release: anonymous row at /compilations/
					return {
						href: item.releaseHref,
						kind: item.kind,
						name: item.releaseName,
						trackCount: item.trackCount
					};
				}

				if ('releaseSlug' in item) {
					// own album: the mentioning artist fronts the album rider;
					// key keeps artist+release identity when one artist surfaces
					// with several albums in the same group
					return {
						href: item.artistHref,
						key: `${item.artistSlug}/${item.releaseSlug}`,
						name: item.artistName,
						riders: [
							{ href: item.releaseHref, name: item.releaseName, trackCount: item.trackCount }
						]
					};
				}

				// bare new-artist announcement
				return {
					href: item.artistHref,
					key: `${item.artistSlug}/`,
					name: item.artistName,
					tag: 'new artist'
				};
			}),
			slug: group.slug
		})),
		recentPosts: getRecentPosts(posts)
	};
};
