import type { CompilationKind } from '@fauxfetus/data-generator';

/** Raw frontmatter `music` entry, artist kind: a bare artist is a new-artist
 *  row; `albums` lists the artist's OWN album slugs — a first-class release
 *  slug here is a loud drift error (release mentions belong in release
 *  entries). Unknown keys are rejected (typo protection). */
export interface NewsArtistEntry {
	artist: string;
	albums?: string[];
}

/** Raw frontmatter `music` entry, release kind: standalone first-class
 *  split/compilation mentions — each slug resolves at /compilations/ and
 *  renders as its own artist-anonymous release row. */
interface NewsReleasesEntry {
	releases: string[];
}

export type NewsMusicEntry = NewsArtistEntry | NewsReleasesEntry;

/** One own-album row inside a resolved music group — no `kind`: the
 *  artist/album pair links into /artists/…. */
export interface PostMusicAlbum {
	slug: string;
	name: string;
	trackCount: number;
}

/** One first-class release row (split/compilation, from a release
 *  entry) — `kind` is required: the row links to /compilations/ and
 *  renders artist-anonymous. */
export type PostReleaseRow = PostMusicAlbum & { kind: CompilationKind };

/** One artist-kind `music` entry resolved against the catalog: the artist
 *  plus their own-album mentions (bare artist = empty `albums`). */
export interface PostArtistGroup {
	artistSlug: string;
	artistName: string;
	albums: PostMusicAlbum[];
}

/** One release-kind `music` entry resolved: first-class split/comp rows
 *  that stand alone — the release is the callout, no mentioning artist. */
export interface PostReleasesGroup {
	releases: PostReleaseRow[];
}

export type PostMusicEntry = PostArtistGroup | PostReleasesGroup;

/** One release row inside a homepage "Recently added" group. A bare
 *  new-artist row carries only the artist fields; an own-album row is
 *  artist-fronted; a first-class release row (kind set) is anonymous. */
export interface NewsReleaseItem {
	artistSlug?: string;
	artistName?: string;
	/** artist-level announcement row (a new artist joins) when absent */
	releaseSlug?: string;
	releaseName?: string;
	/** `compilation`|`split` on first-class release rows — the link routes
	 *  to /compilations/ and the row renders without the artist. Absent
	 *  = own album under /artists/ (or a bare new-artist row). */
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
	music: PostMusicEntry[];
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
