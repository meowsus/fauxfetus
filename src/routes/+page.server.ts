import { getRecentPosts, getRecentReleaseGroups, readNewsSummary } from '#lib/helpers/news.js';
import type { PageServerLoad } from './$types';

/**
 * The homepage is now a "what's new" surface fed by the news directory
 * (content/news/*.md; see #lib/helpers/news.ts):
 * releases listed in post frontmatter drive "Recently added" — reshaped
 * here into Ledger's release/artist-row union — and the newest posts
 * appear as a teaser pointing at /news/ for the full ramblings.
 */
/** One rolled-up Ledger row per mentioning artist within a date group:
 *  own-album mentions concatenate as riders on the artist's row (the
 *  news-post mention pages' grammar), first-appearance order kept, and
 *  a bare `new artist` tag merges into the same row. First-class comp /
 *  split rows are artist-anonymous — they pass through untouched. */
type RecentRow =
	| { href: string; kind: string; name: string }
	| {
			href: string;
			key: string;
			name: string;
			riders?: { href: string; name: string }[];
			tag?: string;
	  };

function collectMentionRows(
	items: ReturnType<typeof getRecentReleaseGroups>[number]['items']
): RecentRow[] {
	const rows: RecentRow[] = [];
	const artistIndex = new Map<
		string,
		{
			href: string;
			key: string;
			name: string;
			riders: { href: string; name: string }[];
			tag?: string;
		}
	>();

	for (const item of items) {
		if ('kind' in item) {
			// first-class release: anonymous row at /compilations/
			rows.push({ href: item.releaseHref, kind: item.kind, name: item.releaseName });
			continue;
		}

		// artist-kind item: one draft row per artist, album items become
		// riders, a bare announcement contributes the `new artist` tag
		let draft = artistIndex.get(item.artistSlug);
		if (!draft) {
			draft = {
				href: item.artistHref,
				key: `${item.artistSlug}/`,
				name: item.artistName,
				riders: []
			};
			artistIndex.set(item.artistSlug, draft);
			rows.push(draft);
		}
		if ('releaseSlug' in item)
			draft.riders.push({ href: item.releaseHref, name: item.releaseName });
		else draft.tag ??= 'new artist';
	}

	return rows;
}

export const load: PageServerLoad = async () => {
	const posts = await readNewsSummary();

	return {
		recentGroups: getRecentReleaseGroups(posts).map((group) => ({
			date: group.date,
			rows: collectMentionRows(group.items),
			slug: group.slug
		})),
		recentPosts: getRecentPosts(posts)
	};
};
