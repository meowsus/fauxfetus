/**
 * SERVER-ONLY: this module pulls in fs/path, so importing it from client
 * code breaks the browser build (fs-extra resolves as a browser external).
 * Consumers are prerender-time load functions and the sitemap +server.ts.
 *
 * The news pipeline replaces the old freeform content.md changelog:
 *
 *   content/news/YYYY-MM-DD-<slug>.md
 *     filename:    publishes the date AND the permalink:
 *                  /news/YYYY-MM-DD-<slug>/ (date keeps it collision-proof;
 *                  lexical sort = chronological)
 *     frontmatter: `title` (required); `music` (optional), a list of
 *                  `{ artist: <artistSlug>, albums?: [<albumSlug>] }`
 *     body:        freeform markdown prose (the ramblings)
 *
 * Anything listed in `music` is "new that people should pay attention to":
 * a newly added artist, a new album, or a better-quality re-rip. Frontmatter
 * `albums` slugs resolve to the artist's own albums first, then fall back
 * to first-class comp/split releases of the same slug — those rows carry
 * `kind` and render at /compilations/ (the release is shared; the
 * mentioning artist still fronts the row). The homepage "Recently added"
 * list and each post's "Added to the catalog" section render from it. Every
 * slug is resolved against static/data/catalog.json at build time and the
 * build fails loudly on drift, so frontmatter-driven links cannot rot
 * silently. Hand-typed /artists/... and /compilations/... links inside post
 * prose get the same drift protection.
 *
 * Split: types in news-types.ts, frontmatter/raw reading in news-parse.ts,
 * catalog drift resolution in news-drift.ts; this file is the public
 * surface + orchestration.
 */
import { marked } from 'marked';
import { readCatalog } from './catalog.js';
import { buildCatalogIndex, resolveMusicGroup, validateProseLinks } from './news-drift.js';
import { excerptFromRaw, loadRawNewsFiles } from './news-parse.js';
import type {
	NewsPost,
	NewsPostMeta,
	NewsPostMetadata,
	NewsReleaseGroup,
	NewsReleaseItem,
	NewsTeaser,
	PostMusicGroup
} from './news-types.js';

export type {
	NewsPost,
	NewsPostMeta,
	NewsPostMetadata,
	NewsReleaseGroup,
	NewsTeaser
} from './news-types.js';

/** Homepage news teaser count. */
export const RECENT_POST_CAP = 3;

let newsCache: NewsPost[] | null = null;

export async function readNews(): Promise<NewsPost[]> {
	if (newsCache) return newsCache;

	const [catalog, rawFiles] = await Promise.all([readCatalog(), loadRawNewsFiles()]);
	const index = buildCatalogIndex(catalog);

	const posts = await Promise.all(
		rawFiles.map(async (raw): Promise<NewsPost> => {
			const music = raw.music
				.map((entry, entryIndex) => resolveMusicGroup(entry, entryIndex, raw.file, index))
				.filter((group): group is PostMusicGroup => group !== null);

			validateProseLinks(raw, index);

			const html = await marked.parse(raw.raw);

			return {
				date: raw.date,
				excerpt: excerptFromRaw(raw.raw),
				html,
				music,
				slug: raw.slug,
				title: raw.title
			};
		})
	);

	if (index.errors.length > 0) {
		throw new Error(
			`News failed to resolve against catalog.json (${index.errors.length} problem(s)):\n${index.errors.join('\n')}`
		);
	}

	newsCache = posts;
	return newsCache;
}

/** Post metadata without bodies: news index, sitemap, permalink discovery. */
export async function readNewsSummary(): Promise<NewsPostMeta[]> {
	const posts = await readNews();
	return posts.map((post) => ({
		date: post.date,
		excerpt: post.excerpt,
		music: post.music,
		slug: post.slug,
		title: post.title
	}));
}

export async function readNewsPost(slug: string): Promise<NewsPost | undefined> {
	return (await readNews()).find((post) => post.slug === slug);
}

/**
 * Homepage "Recently added": announcements grouped for the nested list.
 * Each group is one news post's `music`-frontmatter mentions, newest post
 * first; posts whose items were all superseded elsewhere are skipped. Items
 * are deduped by artist (artist-level announcements) and by artist/album
 * pair; the first mention in newest-first order wins, so a re-rip keeps the
 * newer context and the older announcement's group omits it. A post entry
 * that lists `albums` yields one item per album; a bare artist entry yields
 * a single "new artist" item. The group date links to the post, since the
 * post is what owns each item's date.
 */
/**
 * One music group from a post: bare-artist entries become one "new artist"
 * item, album entries become one release item per album (comp/split
 * mentions included, via their resolved `kind`), all deduped via `seen`.
 */
function collectMusicItems(group: PostMusicGroup, seen: Set<string>): NewsReleaseItem[] {
	const items: NewsReleaseItem[] = [];

	if (group.albums.length === 0 && !seen.has(`artist:${group.artistSlug}`)) {
		seen.add(`artist:${group.artistSlug}`);
		items.push({
			artistName: group.artistName,
			artistSlug: group.artistSlug
		});
	}
	for (const album of group.albums) {
		// Own albums and comp/splits are different releases even at the same
		// slug path... but slugs are unique across both worlds, so the kind
		// segment is informational; it keeps the key self-describing.
		const key = `release:${album.kind ?? 'album'}:${group.artistSlug}/${album.slug}`;

		if (seen.has(key)) continue;
		seen.add(key);
		items.push({
			artistName: group.artistName,
			artistSlug: group.artistSlug,
			...(album.kind !== undefined && { kind: album.kind }),
			releaseName: album.name,
			releaseSlug: album.slug,
			trackCount: album.trackCount
		});
	}

	return items;
}

export function getRecentReleaseGroups(posts: NewsPostMetadata[]): NewsReleaseGroup[] {
	const groups: NewsReleaseGroup[] = [];
	const seen = new Set<string>();

	for (const post of posts) {
		const items = post.music.flatMap((group) => collectMusicItems(group, seen));
		if (items.length > 0) {
			groups.push({ date: post.date, items, slug: post.slug });
		}
	}

	return groups;
}

/** Homepage news teaser: the newest posts' titles + excerpts. */
export function getRecentPosts(
	posts: NewsPostMetadata[],
	cap: number = RECENT_POST_CAP
): NewsTeaser[] {
	return posts.slice(0, cap).map((post) => ({
		date: post.date,
		excerpt: post.excerpt,
		slug: post.slug,
		title: post.title
	}));
}
