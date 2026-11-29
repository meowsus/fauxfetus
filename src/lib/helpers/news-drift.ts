import type { Artist } from '@fauxfetus/data-generator';
import type { RawNewsFile } from './news-parse.js';
import type { NewsMusicEntry, PostMusicGroup } from './news-types.js';

const PROSE_ARTIST_LINK_RE = /\[[^\]]*\]\((\/artists\/[^)\s]+)\)/g;

export interface CatalogIndex {
	artistBySlug: Map<string, Artist>;
	albumNamesByPath: Map<string, string>;
	errors: string[];
}

export function buildCatalogIndex(catalog: Artist[]): CatalogIndex {
	return {
		artistBySlug: new Map(catalog.map((artist) => [artist.slug, artist])),
		albumNamesByPath: new Map(
			catalog.flatMap((artist) =>
				artist.albums.map((album) => [`${artist.slug}/${album.slug}`, album.name] as const)
			)
		),
		errors: []
	};
}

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
		.map((albumSlug) => {
			const album = albumBySlug.get(albumSlug);
			if (!album) {
				const pathHint = index.albumNamesByPath.has(`${entry.artist}/${albumSlug}`)
					? ''
					: ` (the catalog has no ${entry.artist}/${albumSlug} path either)`;
				index.errors.push(
					`${rawFile}: music[${entryIndex}]: artist "${entry.artist}" has no album "${albumSlug}"${pathHint}`
				);
				return null;
			}
			return { slug: album.slug, name: album.name, trackCount: album.tracks.length };
		})
		.filter((album): album is { slug: string; name: string; trackCount: number } => album !== null);

	return {
		artistSlug: artist.slug,
		artistName: artist.name,
		albums
	};
}

/** Hand-typed prose links to the catalog get the same drift protection. */
export function validateProseLinks(raw: RawNewsFile, index: CatalogIndex): void {
	for (const match of raw.raw.matchAll(PROSE_ARTIST_LINK_RE)) {
		const href = match[1].replace(/\/+$/, '');
		const segments = href.split('/').filter(Boolean);
		const artistSlug = segments[1];
		const albumSlug = segments[2];
		const fileRef = `${raw.file}: prose link ${href}:`;

		if (segments.length === 2) {
			if (artistSlug === undefined) {
				index.errors.push(`${fileRef} malformed artist path`);
			} else if (!index.artistBySlug.has(artistSlug)) {
				index.errors.push(`${fileRef} artist "${artistSlug}" not in catalog.json`);
			}
		} else if (segments.length === 3) {
			const artist = artistSlug !== undefined ? index.artistBySlug.get(artistSlug) : undefined;
			const hasAlbum =
				artist !== undefined && artist.albums.some((album) => album.slug === albumSlug);
			if (!hasAlbum) {
				index.errors.push(`${fileRef} no album "${albumSlug}" under artist "${artistSlug}"`);
			}
		} else {
			index.errors.push(`${fileRef} expected /artists/<artist>/ or /artists/<artist>/<album>/`);
		}
	}
}
