/** Raw frontmatter shape; unknown keys are rejected (typo protection). */
export interface NewsMusicEntry {
	artist: string;
	albums?: string[];
}

/** One `music` entry resolved against the catalog (artist-grouped). */
export interface PostMusicGroup {
	artistSlug: string;
	artistName: string;
	albums: Array<{ slug: string; name: string; trackCount: number }>;
}

/** One release row inside a homepage "Recently added" group. */
export interface NewsReleaseItem {
	artistSlug: string;
	artistName: string;
	/** artist-level announcement row (a new artist joins) when absent */
	albumSlug?: string;
	albumName?: string;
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
