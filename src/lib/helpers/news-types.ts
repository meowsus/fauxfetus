import type { CompilationKind } from '@fauxfetus/data-generator';

/** Raw frontmatter shape; unknown keys are rejected (typo protection). */
export interface NewsMusicEntry {
	artist: string;
	albums?: string[];
}

/** One release row inside a music group. Own album by default; a
 * comp/split mention (frontmatter `albums` slug matching a first-class
 * release) resolves with `kind` set and keeps the announcing artist. */
export interface PostMusicAlbum {
	slug: string;
	name: string;
	trackCount: number;
	/** `compilation`|`split` when the row is a first-class comp/split
	 * release (links to /compilations/); absent for own albums. */
	kind?: CompilationKind;
}

/** One `music` entry resolved against the catalog (artist-grouped). */
export interface PostMusicGroup {
	artistSlug: string;
	artistName: string;
	albums: PostMusicAlbum[];
}

/** One release row inside a homepage "Recently added" group. */
export interface NewsReleaseItem {
	artistSlug: string;
	artistName: string;
	/** artist-level announcement row (a new artist joins) when absent */
	releaseSlug?: string;
	releaseName?: string;
	/** `compilation`|`split` when the row is a comp/split release — the
	 * link routes to /compilations/; absent = own album under /artists/. */
	kind?: CompilationKind;
	/** real track count from catalog.json — the ledger's data texture */
	trackCount?: number;
}

/** One announcement's slice of the homepage "Recently added" nested list. */
export interface NewsReleaseGroup {
	/** Full-stem post slug: permalinking at /news/<slug>/ */
	slug: string;
	date: string;
	items: NewsReleaseItem[];
}

export interface NewsPostMeta {
	slug: string;
	title: string;
	/** ISO YYYY-MM-DD, derived from the filename */
	date: string;
	excerpt: string;
	music: PostMusicGroup[];
}

export interface NewsPost extends NewsPostMeta {
	/** Parse-ready markdown body, rendered to HTML at build time. */
	html: string;
}

export interface NewsTeaser {
	slug: string;
	title: string;
	date: string;
	excerpt: string;
}

export type NewsPostMetadata = NewsPost | NewsPostMeta;
