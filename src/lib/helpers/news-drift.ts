import type { Catalog } from '@fauxfetus/data-generator';
import type { RawNewsFile } from './news-parse.js';
import type { NewsMusicEntry, PostMusicAlbum, PostMusicGroup } from './news-types.js';

const PROSE_CATALOG_LINK_RE = /\[[^\]]*\]\((\/(?:artists|compilations)\/[^)\s]+)\)/g;

export interface CatalogIndex {
	artistBySlug: Map<string, Catalog['artists'][number]>;
	compilationBySlug: Map<string, Catalog['compilations'][number]>;
	albumNamesByPath: Map<string, string>;
	errors: string[];
}

/**
 * Index the catalog for news resolution. Own albums index under their
 * `artist/album` path; comp/split releases index by slug so frontmatter
 * comp mentions (`albums: ['<compSlug>']`) resolve via release fallback.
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
 * Resolve one frontmatter `music` entry. The artist must exist (own or
 * comp-only artist). Each `albums` slug resolves to the artist's own
 * album, falling back to a first-class comp/split release with that slug
 * — the mentioning artist is kept for the ledger row, but the release is
 * shared, so comp rows carry `kind` and render at /compilations/.
 */
export function resolveMusicGroup(
	entry: NewsMusicEntry,
	entryIndex: number,
	rawFile: string,
	index: CatalogIndex
): PostMusicGroup | null {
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
			resolveMusicAlbum({ albumBySlug, albumSlug, entry, entryIndex, index, rawFile })
		)
		.filter((album): album is PostMusicAlbum => album !== null);

	return {
		albums,
		artistName: artist.name,
		artistSlug: artist.slug
	};
}

/** Inputs for one frontmatter `albums` slug resolution. */
interface MusicAlbumResolution {
	albumSlug: string;
	/** Own-album lookup for the mentioning artist. */
	albumBySlug: Map<string, Catalog['artists'][number]['albums'][number]>;
	entry: NewsMusicEntry;
	entryIndex: number;
	index: CatalogIndex;
	rawFile: string;
}

/** Resolve one frontmatter `albums` slug per the release-fallback rules in
 * resolveMusicGroup; unknown slugs record an index error. */
function resolveMusicAlbum({
	albumBySlug,
	albumSlug,
	entry,
	entryIndex,
	index,
	rawFile
}: MusicAlbumResolution): PostMusicAlbum | null {
	const album = albumBySlug.get(albumSlug);

	if (album !== undefined) {
		return { name: album.name, slug: album.slug, trackCount: album.tracks.length };
	}

	const compilation = index.compilationBySlug.get(albumSlug);

	if (compilation !== undefined) {
		return {
			kind: compilation.kind,
			name: compilation.name,
			slug: compilation.slug,
			trackCount: compilation.tracks.length
		};
	}

	const pathHint = index.albumNamesByPath.has(`${entry.artist}/${albumSlug}`)
		? ''
		: ` (the catalog has no ${entry.artist}/${albumSlug} path either)`;
	index.errors.push(
		`${rawFile}: music[${entryIndex}]: artist "${entry.artist}" has no album "${albumSlug}"${pathHint}`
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
