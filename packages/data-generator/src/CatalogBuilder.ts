import { ApeTag, type IAudioMetadata, type PathMetadataTuple } from '@fauxfetus/data-validator';
import slugify from 'slugify';
import type {
	Album,
	AppearsOn,
	Artist,
	Catalog,
	Compilation,
	CompilationKind,
	Track
} from './Types';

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

/** Sort key that demotes a leading `The ` so `The Cold Lamper` sorts as
 * `Cold Lamper`. Used for every name sort in the catalog — artists,
 * albums, compilations, appearsOn. */
const theStripped = (name: string) => name.replace(/^The\s+/i, '');

/** Case-insensitive The-stripped name comparator (shared by all sorts). */
function theStrippedCompare(a: string, b: string): number {
	return theStripped(a).localeCompare(theStripped(b), undefined, { sensitivity: 'base' });
}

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

/** Verify every file of a release: ALBUM tag equals the release name and
 * the file lives in one of the two comp/split trees. Returns the set of
 * directories the release spans (must end up a single element). */
function auditCompilationFiles(
	tuples: PathMetadataTuple[],
	releaseName: string
): Set<string> {
	const dirs = new Set<string>();

	for (const [audioUrl, metadata] of tuples) {
		const albumName = findAPEv2TagValue(metadata, ApeTag.Album);

		if (albumName !== releaseName) {
			throw new Error(
				`Compilation drift: file '${audioUrl}' has ALBUM tag '${albumName}' but its release is '${releaseName}' (COMPILATION tag).`
			);
		}

		dirs.add(audioUrl.split('/')[0] ?? '');
	}

	return dirs;
}

/** `_COMPS` → `compilation`, `_SPLITS` → `split`; anything else (a file
 * outside the comp trees, or a release straddling both) throws. */
function compilationKind(kindDirs: Set<string>, releaseName: string): CompilationKind {
	if (kindDirs.has('_COMPS')) {
		if (kindDirs.has('_SPLITS')) {
			throw new Error(
				`Compilation '${releaseName}' spans _COMPS and _SPLITS — every file of a release must live in one tree.`
			);
		}
		if (kindDirs.size === 1) return 'compilation';
	} else if (kindDirs.has('_SPLITS')) {
		if (kindDirs.size === 1) return 'split';
	}

	throw new Error(
		`Compilation '${releaseName}' has files outside _COMPS/_SPLITS (${[...kindDirs].join(', ')}).`
	);
}

interface SlugAllocation {
	/// release name that claimed the slug first
	claim: Map<string, string>;
}

/** Reserve the release's slug namespace: unique across releases and
 * never the zip sidecar's reserved `cache` name. Throws otherwise. */
function reserveCompilationSlug(
	slug: string,
	releaseName: string,
	allocation: SlugAllocation
): void {
	if (slug === 'cache') {
		throw new Error(
			`Compilation slug '${slug}' collides with the zip sidecar's reserved cache name (release '${releaseName}').`
		);
	}
	if (allocation.claim.has(slug)) {
		throw new Error(
			`Compilation slug collision: '${slug}' already used by release '${allocation.claim.get(slug)}' (also '${releaseName}').`
		);
	}
	allocation.claim.set(slug, releaseName);
}

/** Build the release tracklist: true performer per track, sorted by
 * number, with a loud duplicate-slug guard (comp track pages are
 * `/compilations/{comp}/{track}` — titles must be distinct). */
function buildCompilationTracks(
	tuples: PathMetadataTuple[],
	releaseName: string
): Track[] {
	const tracks = tuples.map(([audioUrl, metadata]) => metadataToTrack(audioUrl, metadata, true));

	sortTracksByNumber(tracks);

	const trackSlugCounts = new Map<string, number>();

	for (const track of tracks) {
		trackSlugCounts.set(track.slug, (trackSlugCounts.get(track.slug) ?? 0) + 1);
	}

	const duplicated = [...trackSlugCounts.entries()].filter(([, count]) => count > 1);

	if (duplicated.length > 0) {
		throw new Error(
			`Compilation '${releaseName}' has duplicate track slugs (same title twice): ${duplicated
				.map(([trackSlug, count]) => `'${trackSlug}' ×${count}`)
				.join(', ')}.`
		);
	}

	return tracks;
}

/**
 * Build first-class compilation/split releases from the comp-flagged
 * audio tuples (files ingested from `_COMPS/` and `_SPLITS/`).
 *
 * Grouping key is the globally-unique COMPILATION tag (the release
 * name). One record per release — no per-artist copies; track slugs
 * must be unique within a release.
 */
export function buildCompilations(compilationsTuples: PathMetadataTuple[]): Compilation[] {
	const tuplesByCompilationName: Record<string, PathMetadataTuple[]> = {};

	for (const tuple of compilationsTuples) {
		const compilationName = findAPEv2TagValue(tuple[1], ApeTag.Compilation);

		tuplesByCompilationName[compilationName] ??= [];

		tuplesByCompilationName[compilationName].push(tuple);
	}

	const compilations: Compilation[] = [];
	const allocation: SlugAllocation = { claim: new Map() };

	for (const [releaseName, tuples] of Object.entries(tuplesByCompilationName)) {
		// The release name is the grouping key itself (the COMPILATION tag
		// value), so no tag re-read is needed here.
		const kind = compilationKind(auditCompilationFiles(tuples, releaseName), releaseName);
		const slug = createSlug(releaseName);

		reserveCompilationSlug(slug, releaseName, allocation);

		// performers: distinct ARTIST tag values, sorted The-stripped
		const artistNames = [
			...new Set(tuples.map((tuple) => findAPEv2TagValue(tuple[1], ApeTag.Artist)))
		];

		artistNames.sort(theStrippedCompare);

		compilations.push({
			slug,
			name: releaseName,
			kind,
			artists: artistNames.map((artistName) => ({ slug: createSlug(artistName), name: artistName })),
			tracks: buildCompilationTracks(tuples, releaseName)
		});
	}

	return compilations;
}

/** One copy of the comp-only artist merge: artists who perform on
 * compilations but have no own-album dict entries get a stub Artist so
 * their page survives off `appearsOn` alone. Mutates `artists`. */
export function mergeCompilationArtists(
	artists: Artist[],
	compilations: Compilation[]
): void {
	const bySlug = new Map<string, Artist>();

	for (const artist of artists) {
		bySlug.set(artist.slug, artist);
	}

	const namesBySlug = new Map<string, string>();

	for (const compilation of compilations) {
		for (const artist of compilation.artists) {
			namesBySlug.set(artist.slug, artist.name);
		}
	}

	for (const [artistSlug, artistName] of namesBySlug) {
		if (!bySlug.has(artistSlug)) {
			const created: Artist = { slug: artistSlug, name: artistName, albums: [], appearsOn: [] };

			artists.push(created);
			bySlug.set(artistSlug, created);
		}
	}
}

/** Populate every artist's `appearsOn` from the compilation list, sorted
 * The-stripped. Mutates `artists`. */
export function assignAppearsOn(artists: Artist[], compilations: Compilation[]): void {
	const bySlug = new Map<string, Artist>();

	for (const artist of artists) {
		artist.appearsOn = [];
		bySlug.set(artist.slug, artist);
	}

	for (const compilation of compilations) {
		for (const compilationArtist of compilation.artists) {
			const artist = bySlug.get(compilationArtist.slug);

			if (!artist) continue;

			artist.appearsOn.push({ slug: compilation.slug, name: compilation.name, kind: compilation.kind });
		}
	}

	for (const artist of artists) {
		artist.appearsOn.sort((a, b) => theStrippedCompare(a.name, b.name));
	}
}

/**
 * We build the catalog from the compiled metadata dictionary. Own albums
 * only — comp/split releases come from buildCompilations as first-class
 * records and are never duplicated into artist album lists.
 */
export function buildCatalog(dictionary: MetadataDictionary): Artist[] {
	const catalog: Artist[] = [];

	for (const [artistName, albumData] of Object.entries(dictionary)) {
		const artistSlug = createSlug(artistName);
		const artist: Artist = {
			slug: artistSlug,
			name: artistName,
			albums: [],
			appearsOn: []
		};

		for (const [albumName, trackData] of Object.entries(albumData)) {
			const albumSlug = createSlug(albumName);

			const album: Album = {
				slug: albumSlug,
				name: albumName,
				artistSlug,
				artistName,
				tracks: []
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

/** Track-number sort shared by album and compilation tracklists (nulls last). */
function sortTracksByNumber(tracks: Track[]): void {
	tracks.sort((a, b) => {
		if (a.number === null && b.number === null) return 0;
		if (a.number === null) return 1;
		if (b.number === null) return -1;

		return a.number - b.number;
	});
}

export function sortCatalog(catalog: Catalog): void {
	// Sort artists by name
	catalog.artists.sort((a, b) => theStrippedCompare(a.name, b.name));

	for (const artist of catalog.artists) {
		// Sort albums by name
		artist.albums.sort((a, b) => theStrippedCompare(a.name, b.name));

		for (const album of artist.albums) {
			// Sort tracks by track number
			sortTracksByNumber(album.tracks);
		}
	}

	// Sort compilations by name so the index page keeps catalog order
	catalog.compilations.sort((a, b) => theStrippedCompare(a.name, b.name));
}

/**
 * Strip the per-track `metadata` field from the catalog for
 * catalog.json. The catalog is read by every page server load function
 * (artists, [artistSlug], [artistSlug]/[albumSlug],
 * [artistSlug]/[albumSlug]/[trackSlug], compilations/*). None of them
 * read the per-track `metadata` field — that lives in `track-metadata.json`
 * and is only consulted by the track page. Stripping here drops
 * catalog.json from ~330 MB to ~1 MB.
 */
export function buildCatalogJson(catalog: Catalog): Catalog {
	return {
		artists: catalog.artists.map((artist) => ({
			slug: artist.slug,
			name: artist.name,
			appearsOn: artist.appearsOn,
			albums: artist.albums.map((album) => ({
				slug: album.slug,
				name: album.name,
				artistSlug: album.artistSlug,
				artistName: album.artistName,
				tracks: album.tracks.map((track) => stripTrack(track))
			}))
		})),
		compilations: catalog.compilations.map((compilation) => ({
			slug: compilation.slug,
			name: compilation.name,
			kind: compilation.kind,
			artists: compilation.artists,
			tracks: compilation.tracks.map((track) => stripTrack(track))
		}))
	};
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

/** Catalog-shaped projection of a track (drops the optional metadata
 * payload; keeps every navigational field). */
function stripTrack(track: Track) {
	return {
		slug: track.slug,
		name: track.name,
		number: track.number,
		artistSlug: track.artistSlug,
		artistName: track.artistName,
		albumSlug: track.albumSlug,
		albumName: track.albumName,
		isCompilation: track.isCompilation,
		audioUrl: track.audioUrl
	};
}
