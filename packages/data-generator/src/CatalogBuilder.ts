import { ApeTag, type IAudioMetadata, type PathMetadataTuple } from '@fauxfetus/data-validator';
import slugify from 'slugify';
import type { Album, Artist, Catalog, Compilation, CompilationKind, Track } from './Types';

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

/** APEv2 block accessor. `ValidMetadataSchema` requires APEv2 tags on every
 * ingested file, so `?? []` only satisfies the Record type under
 * `noUncheckedIndexedAccess`. */
export const apev2Tags = (metadata: IAudioMetadata) => metadata.native['APEv2'] ?? [];

/** APEv2 tag lookup; throws on a missing tag or non-string value. A throw
 * here is an invariant failure — the validator already guaranteed the tag
 * exists as a string, so the error means validation regressed or was
 * bypassed, not a user-facing validation error. */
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
function auditCompilationFiles(tuples: PathMetadataTuple[], releaseName: string): Set<string> {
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
	if (kindDirs.has('_COMPS') && kindDirs.has('_SPLITS')) {
		throw new Error(`Compilation '${releaseName}' spans both _COMPS and _SPLITS.`);
	}
	if (kindDirs.size === 1) {
		if (kindDirs.has('_COMPS')) return 'compilation';
		if (kindDirs.has('_SPLITS')) return 'split';
	}

	throw new Error(`Compilation '${releaseName}' has files outside _COMPS/_SPLITS.`);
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
		throw new Error(`Slug '${slug}' collides with the reserved 'cache' name ('${releaseName}').`);
	}
	if (allocation.claim.has(slug)) {
		throw new Error(
			`Slug '${slug}' taken by '${allocation.claim.get(slug)}' (also '${releaseName}').`
		);
	}
	allocation.claim.set(slug, releaseName);
}

/** Release tracklist: true performer per track, sorted by number, with a
 * loud duplicate-slug guard (comp track pages need distinct titles). */
function buildCompilationTracks(tuples: PathMetadataTuple[], releaseName: string): Track[] {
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

/** Build first-class compilation/split releases from the comp-flagged
 * audio tuples (`_COMPS/`, `_SPLITS/`): one record per globally-unique
 * COMPILATION tag; track slugs must be unique within a release. */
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

		// performers: distinct ARTIST tags, sorted The-stripped
		const artistNames = [
			...new Set(tuples.map((tuple) => findAPEv2TagValue(tuple[1], ApeTag.Artist)))
		].sort(theStrippedCompare);

		compilations.push({
			slug,
			name: releaseName,
			kind,
			artists: artistNames.map((artistName) => ({
				slug: createSlug(artistName),
				name: artistName
			})),
			tracks: buildCompilationTracks(tuples, releaseName)
		});
	}

	return compilations;
}

/** Comp-only artists (performers with no own-album dict entries) get a
 * stub Artist so their page survives off `appearsOn` alone. Mutates. */
export function mergeCompilationArtists(artists: Artist[], compilations: Compilation[]): void {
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
 * The-stripped. Mutates. */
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

			artist.appearsOn.push({
				slug: compilation.slug,
				name: compilation.name,
				kind: compilation.kind
			});
		}
	}

	for (const artist of artists) {
		artist.appearsOn.sort((a, b) => theStrippedCompare(a.name, b.name));
	}
}

/** Own albums only — comp/split releases come from buildCompilations as
 * first-class records and are never duplicated into artist album lists. */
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
	catalog.artists.sort((a, b) => theStrippedCompare(a.name, b.name));

	for (const artist of catalog.artists) {
		artist.albums.sort((a, b) => theStrippedCompare(a.name, b.name));

		for (const album of artist.albums) {
			sortTracksByNumber(album.tracks);
		}
	}

	// Index pages render in catalog order
	catalog.compilations.sort((a, b) => theStrippedCompare(a.name, b.name));
}

/** Strip the per-track `metadata` field for catalog.json; that payload
 * lives in track-metadata.json (only the track page consults it), and
 * stripping drops catalog.json from ~330 MB to ~1 MB. */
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

/** Single place for IAudioMetadata → Track (flat tracks.json path too). */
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
 * payload; keeps every navigational field plus the loudness gain — assigned
 * before any serialization, so present on every generated track). */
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
		audioUrl: track.audioUrl,
		gain: track.gain ?? 0
	};
}
