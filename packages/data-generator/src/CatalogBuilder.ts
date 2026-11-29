import { ApeTag, type IAudioMetadata, type PathMetadataTuple } from '@fauxfetus/data-validator';
import slugify from 'slugify';
import type { Album, Artist, Track } from './Types';

export type MetadataDictionary = Record<
	string,
	Record<
		string,
		{
			audioUrl: string;
			metadata: IAudioMetadata;
		}[]
	>
>;

export const createSlug = (str: string) => slugify(str, { lower: true, strict: true });

/**
 * APEv2 tag block accessor. `ValidMetadataSchema` requires APEv2 tags on
 * every ingested file, so on post-validation metadata the `?? []` never
 * fires — it only satisfies the Record type under
 * `noUncheckedIndexedAccess`.
 */
export const apev2Tags = (metadata: IAudioMetadata) => metadata.native['APEv2'] ?? [];

/**
 * Look up an APEv2 tag value in a metadata block.
 *
 * Throws if the tag is missing or its value isn't a string. This is treated
 * as an *invariant* by the rest of this module: the validator's
 * `validateApeTags` check has already guaranteed the tag exists and is a
 * string before we get here, so any throw is a real bug (validation
 * regressed or was bypassed), not a user-facing validation error.
 */
export const findAPEv2TagValue = (metadata: IAudioMetadata, tagId: ApeTag): string => {
	const tag = apev2Tags(metadata).find((tag) => tag.id === (tagId as string));

	if (!tag) throw new Error(`Invariant violated: ${tagId} tag missing after validation`);
	if (typeof tag.value !== 'string') {
		throw new Error(`Invariant violated: ${tagId} value is not a string after validation`);
	}

	return tag.value;
};

// Safe to assume APEv2 tags are well-formed here — the validator's
// prerequisite check has already guaranteed it.
export function buildMetadataDictionary(tuples: PathMetadataTuple[]): MetadataDictionary {
	const dictionary: MetadataDictionary = {};

	for (const [audioUrl, metadata] of tuples) {
		const artistName = findAPEv2TagValue(metadata, ApeTag.Artist);

		dictionary[artistName] ??= {};

		const albumName = findAPEv2TagValue(metadata, ApeTag.Album);

		dictionary[artistName][albumName] ??= [];

		dictionary[artistName][albumName].push({
			audioUrl,
			metadata
		});
	}

	return dictionary;
}

// Safe to assume APEv2 tags are well-formed here — see buildMetadataDictionary.
export function backfillCompilations(
	compilationsTuples: PathMetadataTuple[],
	dictionary: MetadataDictionary
): void {
	//  First, we group our array of compilation tuples by the *globally unique* compilation
	//  name, so that we can access the metadata per grouping individually
	const tuplesByCompilationName: Record<string, PathMetadataTuple[]> = {};

	for (const [path, metadata] of compilationsTuples) {
		const compilationName = findAPEv2TagValue(metadata, ApeTag.Compilation);

		tuplesByCompilationName[compilationName] ??= [];

		tuplesByCompilationName[compilationName].push([path, metadata]);
	}

	// Next, we iterate over each of the sets of groupings
	for (const tuples of Object.values(tuplesByCompilationName)) {
		const artistNames = new Set<string>();

		// ...And the metadata therein, to collect each artist assigned to the grouping.
		for (const [, metadata] of tuples) {
			const artistName = findAPEv2TagValue(metadata, ApeTag.Artist);

			artistNames.add(artistName);
		}

		// After the artists are gathered, we iterate over the grouping again
		for (const [audioUrl, metadata] of tuples) {
			// ...Before iterating over the artists present in the grouping to augment
			// the existent navigable catalog which may or may not contain some of the data.
			// The purpose of this is to be able to completely duplicate the album's track
			// listing across any number of artists present in the grouping.
			for (const artistName of artistNames) {
				dictionary[artistName] ??= {};

				const albumName = findAPEv2TagValue(metadata, ApeTag.Album);

				dictionary[artistName][albumName] ??= [];

				dictionary[artistName][albumName].push({
					audioUrl,
					metadata
				});
			}
		}
	}
}

/**
 * We build the catalog from the compiled metadata dictionary.
 */
export function buildCatalog(dictionary: MetadataDictionary): Artist[] {
	const catalog: Artist[] = [];

	for (const [artistName, albumData] of Object.entries(dictionary)) {
		const artistSlug = createSlug(artistName);
		const artist: Artist = {
			slug: artistSlug,
			name: artistName,
			albums: []
		};

		for (const [albumName, trackData] of Object.entries(albumData)) {
			const albumSlug = createSlug(albumName);

			const isCompilation = trackData.some((track) =>
				apev2Tags(track.metadata).some((tag) => tag.id === (ApeTag.Compilation as string))
			);

			const album: Album = {
				slug: albumSlug,
				name: albumName,
				artistSlug,
				artistName,
				tracks: [],
				isCompilation
			};

			for (const { audioUrl, metadata } of trackData) {
				album.tracks.push(metadataToTrack(audioUrl, metadata));
			}

			artist.albums.push(album);
		}

		catalog.push(artist);
	}

	return catalog;
}

export function sortCatalog(catalog: Artist[]): void {
	// Sort artists by name
	catalog.sort((a, b) => {
		const nameA = a.name.replace(/^The\s+/i, '');
		const nameB = b.name.replace(/^The\s+/i, '');

		return nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
	});

	for (const artist of catalog) {
		// Sort albums by name
		artist.albums.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

		for (const album of artist.albums) {
			// Sort tracks by track number
			album.tracks.sort((a, b) => {
				if (a.number === null && b.number === null) return 0;
				if (a.number === null) return 1;
				if (b.number === null) return -1;

				return a.number - b.number;
			});
		}
	}
}

/**
 * Strip the per-track `metadata` field from the catalog for
 * catalog.json. The catalog is read by every page's server load
 * function (artists, [artistSlug], [artistSlug]/[albumSlug],
 * [artistSlug]/[albumSlug]/[trackSlug]). None of them read the
 * per-track `metadata` field — that lives in `track-metadata.json`
 * and is only consulted by the track page. Stripping here drops
 * catalog.json from ~330 MB to ~1 MB.
 */
export function buildCatalogJson(catalog: Artist[]): Artist[] {
	return catalog.map((artist) => ({
		slug: artist.slug,
		name: artist.name,
		albums: artist.albums.map((album) => ({
			slug: album.slug,
			name: album.name,
			artistSlug: album.artistSlug,
			artistName: album.artistName,
			isCompilation: album.isCompilation,
			tracks: album.tracks.map((track) => ({
				slug: track.slug,
				name: track.name,
				number: track.number,
				artistSlug: track.artistSlug,
				artistName: track.artistName,
				albumSlug: track.albumSlug,
				albumName: track.albumName,
				isCompilation: track.isCompilation,
				audioUrl: track.audioUrl
			}))
		}))
	}));
}

/** Single place for IAudioMetadata → Track. Lives beside the catalog
 * builders that feed it; imported by DataGenerator for the flat
 * tracks.json path too. */
export function metadataToTrack(
	audioUrl: string,
	metadata: IAudioMetadata,
	omitMetadata = false
): Track {
	const trackName = findAPEv2TagValue(metadata, ApeTag.Title);
	const artistName = findAPEv2TagValue(metadata, ApeTag.Artist);
	const albumName = findAPEv2TagValue(metadata, ApeTag.Album);
	const isCompilation = !!apev2Tags(metadata).find(
		(tag) => tag.id === (ApeTag.Compilation as string)
	)?.value;

	const track: Track = {
		slug: createSlug(trackName),
		name: trackName,
		number: metadata.common.trackNumber ?? null,

		artistSlug: createSlug(artistName),
		artistName,
		albumSlug: createSlug(albumName),
		albumName,

		isCompilation,

		audioUrl
	};

	if (omitMetadata) {
		return track;
	}

	track.metadata = metadata;

	return track;
}
