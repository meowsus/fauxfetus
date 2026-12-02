import type { Catalog } from '@fauxfetus/data-generator';
import type { RawNewsFile } from './news-parse.js';
import type {
	NewsArtistEntry,
	NewsMusicEntry,
	PostArtistGroup,
	PostMusicAlbum,
	PostMusicEntry,
	PostReleaseRow,
	PostReleasesGroup
} from './news-types.js';
import { albumPath, artistPath, compilationPath, rootPath } from './paths.js';

// News pipeline drift resolution. Href fields use rootPath() (see
// paths.ts): this module runs inside readNews()'s memoized parse, where
// kit resolve() would bake the first rendering page's request-store
// prefix into hrefs shared across every later page.
const PROSE_CATALOG_LINK_RE = /\[[^\]]*\]\((\/(?:artists|compilations)\/[^)\s]+)\)/g;

export interface CatalogIndex {
	artistBySlug: Map<string, Catalog['artists'][number]>;
	compilationBySlug: Map<string, Catalog['compilations'][number]>;
	albumNamesByPath: Map<string, string>;
	errors: string[];
}

/**
 * Index the catalog for news resolution. Own albums index under their
 * `artist/album` path (for prose-link checks and drift hints);
 * comp/split releases index by slug so `releases` frontmatter entries
 * resolve against them.
 */
export function buildCatalogIndex(catalog: Catalog): CatalogIndex {
	return {
		albumNamesByPath: new Map(
			catalog.artists.flatMap((artist) =>
				artist.albums.map((album) => [`${artist.slug}/${album.slug}`, album.name] as const)
			)
		),
		artistBySlug: new Map(catalog.artists.map((artist) => [artist.slug, artist])),
		compilationBySlug: new Map(
			catalog.compilations.map((compilation) => [compilation.slug, compilation])
		),
		errors: []
	};
}

/**
 * Resolve one frontmatter `music` entry. Release entries resolve each
 * slug against first-class releases only (unknown slug = loud drift
 * error); artist entries resolve the artist plus their OWN albums —
 * a first-class slug under `albums` is a loud drift error, since release
 * mentions belong in `releases` entries (splits/comps stand alone).
 */
export function resolveMusicGroup(
	entry: NewsMusicEntry,
	entryIndex: number,
	rawFile: string,
	index: CatalogIndex
): PostMusicEntry | null {
	return 'releases' in entry
		? resolveReleasesGroup({ entryIndex, index, rawFile, slugs: entry.releases })
		: resolveArtistGroup({ entry, entryIndex, index, rawFile });
}

/** Inputs for resolving one frontmatter `releases` entry. */
interface ReleasesResolution {
	entryIndex: number;
	index: CatalogIndex;
	rawFile: string;
	slugs: string[];
}

/** Resolve one frontmatter `releases` entry: every slug must be a
 * first-class split/compilation release; misses record index errors. */
function resolveReleasesGroup({
	entryIndex,
	index,
	rawFile,
	slugs
}: ReleasesResolution): PostReleasesGroup | null {
	const releases = slugs
		.map((slug): PostReleaseRow | null => {
			const compilation = index.compilationBySlug.get(slug);
			if (compilation !== undefined) {
				return {
					href: rootPath(compilationPath(compilation.slug)),
					kind: compilation.kind,
					name: compilation.name,
					slug: compilation.slug,
					trackCount: compilation.tracks.length
				};
			}
			index.errors.push(
				`${rawFile}: music[${entryIndex}]: no first-class release "${slug}" in catalog.json (releases entries are for splits and compilations only)`
			);
			return null;
		})
		.filter((release): release is PostReleaseRow => release !== null);

	return { releases };
}

/** Inputs for resolving one frontmatter artist entry. */
interface ArtistResolution {
	entry: NewsArtistEntry;
	entryIndex: number;
	index: CatalogIndex;
	rawFile: string;
}

/** Resolve one frontmatter artist entry: the artist must exist (own or
 * comp-only artist); `albums` slugs must be the artist's own albums. */
function resolveArtistGroup({
	entry,
	entryIndex,
	index,
	rawFile
}: ArtistResolution): PostArtistGroup | null {
	const artist = index.artistBySlug.get(entry.artist);
	if (!artist) {
		index.errors.push(
			`${rawFile}: music[${entryIndex}]: no artist "${entry.artist}" in catalog.json`
		);
		return null;
	}

	const albumBySlug = new Map(artist.albums.map((album) => [album.slug, album]));

	const albums = (entry.albums ?? [])
		.map((albumSlug): PostMusicAlbum | null =>
			resolveOwnAlbum({ albumBySlug, albumSlug, entry, entryIndex, index, rawFile })
		)
		.filter((album): album is PostMusicAlbum => album !== null);

	return {
		albums,
		artistHref: rootPath(artistPath(artist.slug)),
		artistName: artist.name,
		artistSlug: artist.slug
	};
}

/** Inputs for one frontmatter `albums` slug resolution. */
interface OwnAlbumResolution {
	albumBySlug: Map<string, Catalog['artists'][number]['albums'][number]>;
	albumSlug: string;
	entry: NewsArtistEntry;
	entryIndex: number;
	index: CatalogIndex;
	rawFile: string;
}

/** Resolve one frontmatter `albums` slug against the mentioning artist's
 * own albums only; a miss records an index error (first-class releases
 * live in `releases` entries, never under `albums`). */
function resolveOwnAlbum({
	albumBySlug,
	albumSlug,
	entry,
	entryIndex,
	index,
	rawFile
}: OwnAlbumResolution): PostMusicAlbum | null {
	const album = albumBySlug.get(albumSlug);

	if (album !== undefined) {
		return {
			href: rootPath(albumPath(entry.artist, album.slug)),
			name: album.name,
			slug: album.slug,
			trackCount: album.tracks.length
		};
	}

	const pathHint = index.albumNamesByPath.has(`${entry.artist}/${albumSlug}`)
		? ''
		: ` (the catalog has no ${entry.artist}/${albumSlug} path either)`;
	index.errors.push(
		`${rawFile}: music[${entryIndex}]: artist "${entry.artist}" has no own album "${albumSlug}"${pathHint} — first-class releases belong in "releases" entries`
	);

	return null;
}

/**
 * Hand-typed prose links to the catalog get the same drift protection.
 * Both route families validate: /artists/<artist>/ and
 * /artists/<artist>/<album>/ (own albums only), and /compilations/<slug>/
 * plus its optional /<trackSlug>/ release links.
 */
export function validateProseLinks(raw: RawNewsFile, index: CatalogIndex): void {
	for (const match of raw.raw.matchAll(PROSE_CATALOG_LINK_RE)) {
		const href = match[1]?.replace(/\/+$/, '') ?? '';
		const segments = href.split('/').filter(Boolean);
		const fileRef = `${raw.file}: prose link ${href}:`;

		if (segments[0] === 'compilations') {
			validateCompilationProseLink(segments, fileRef, index);
		} else {
			validateArtistProseLink(segments, fileRef, index);
		}
	}
}

/** /artists/<artist>/ or /artists/<artist>/<album>/ (own albums only). */
function validateArtistProseLink(segments: string[], fileRef: string, index: CatalogIndex): void {
	const artistSlug = segments[1];

	if (segments.length === 2) {
		if (artistSlug === undefined) {
			index.errors.push(`${fileRef} malformed artist path`);
		} else if (!index.artistBySlug.has(artistSlug)) {
			index.errors.push(`${fileRef} artist "${artistSlug}" not in catalog.json`);
		}
	} else if (segments.length === 3) {
		const albumSlug = segments[2];
		const artist = artistSlug !== undefined ? index.artistBySlug.get(artistSlug) : undefined;
		const hasAlbum = artist?.albums.some((album) => album.slug === albumSlug) ?? false;

		if (!hasAlbum) {
			index.errors.push(`${fileRef} no album "${albumSlug}" under artist "${artistSlug}"`);
		}
	} else {
		index.errors.push(`${fileRef} expected /artists/<artist>/ or /artists/<artist>/<album>/`);
	}
}

/** /compilations/<slug>/ plus its optional /<trackSlug>/ release link. */
function validateCompilationProseLink(
	segments: string[],
	fileRef: string,
	index: CatalogIndex
): void {
	const compSlug = segments[1];

	if (segments.length === 2) {
		if (compSlug === undefined) {
			index.errors.push(`${fileRef} malformed compilation path`);
		} else if (!index.compilationBySlug.has(compSlug)) {
			index.errors.push(`${fileRef} compilation "${compSlug}" not in catalog.json`);
		}
	} else if (segments.length === 3) {
		const trackSlug = segments[2];
		const compilation = compSlug !== undefined ? index.compilationBySlug.get(compSlug) : undefined;
		const hasTrack = compilation?.tracks.some((track) => track.slug === trackSlug) ?? false;

		if (!hasTrack) {
			index.errors.push(`${fileRef} no track "${trackSlug}" under compilation "${compSlug}"`);
		}
	} else {
		index.errors.push(`${fileRef} expected /compilations/<slug>/ or /compilations/<slug>/<track>/`);
	}
}
