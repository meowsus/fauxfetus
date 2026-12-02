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

/** One album/release row inside a resolved music group: `href` is the
 *  resolved target — own rows (no `kind`) link into /artists/…; rows
 *  carrying `kind` (PostReleaseRow) link into /compilations/…. */
export interface PostMusicAlbum {
	/** Resolved release href for the row's link. */
	href: string;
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
	/** Resolved artist-archive href for the mentioning artist. */
	artistHref: string;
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

/** One release row inside a homepage "Recently added" group — a union,
 *  not a bag of optional fields: a bare new-artist row carries only the
 *  artist fields (the row renders the data-true `new artist` tag); an
 *  own-album row fronts the mentioning artist with the album as its
 *  rider; a first-class release row (kind set) stands anonymous at
 *  /compilations/… (modeled on `kind` `compilation`|`split`). Every href
 *  is resolved page-independently (rootPath — never kit resolve());
 *  trackCount is the real catalog.json figure. */
export type NewsReleaseItem =
	| { artistHref: string; artistName: string; artistSlug: string }
	| {
			artistHref: string;
			artistName: string;
			artistSlug: string;
			releaseHref: string;
			releaseName: string;
			releaseSlug: string;
			trackCount: number;
	  }
	| {
			kind: CompilationKind;
			releaseHref: string;
			releaseName: string;
			releaseSlug: string;
			trackCount: number;
	  };

/** One announcement's slice of the homepage "Recently added" nested list. */
export interface NewsReleaseGroup {
	/** Full-stem post slug: permalinking at /news/<slug>/ */
	slug: string;

	/** Resolved post permalink — the group date's href. */
	href: string;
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
