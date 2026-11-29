import type { CompilationKind } from './Types';

/** The search-index.json contract, owned by the file's writer (see
 * DataGenerator.writeSearchIndexJson). The on-disk format is nested
 * artist → album → track so each name and slug serializes once instead
 * of once per placement (a 99/239/3,532-entry flat list ran ~700 KB
 * raw; nested runs ~330 KB), plus one flat compilation node per
 * first-class comp/split release. The header search inflates a file of
 * this shape back into the flat `SearchIndexEntry` list at load. */

export interface SearchIndexArtist {
	type: 'artist';
	name: string;
	slug: string;
	albums: SearchIndexAlbum[];
}

/** Flat compilation node: one per release (comps + splits), sibling of
 * artist nodes. Its tracks carry their true performer plus the
 * `compilation` placement flag so the client can route them under
 * `/compilations/…`. */
export interface SearchIndexCompilation {
	type: 'compilation';
	name: string;
	slug: string;
	kind: CompilationKind;
	tracks: SearchIndexTrack[];
}

export interface SearchIndexAlbum {
	type: 'album';
	name: string;
	slug: string;
	tracks: SearchIndexTrack[];
}

export interface SearchIndexTrack {
	type: 'track';
	name: string;
	slug: string;

	/** Performer attribution: in albums, written only when the track's
	 * performing artist differs from the album's host artist; in
	 * compilations, always written (the release is not an artist). */
	artistSlug?: string;
	artistName?: string;

	/** Comp placement marker (compilation-node tracks only). */
	compilation?: boolean;
}

export type SearchIndexFile = (SearchIndexArtist | SearchIndexCompilation)[];

/** Flattened search entry (what the header search filters over after
 * inflating nested search-index.json at load). None of the heavy catalog
 * payload — just enough to name and route to a page. */
export interface SearchIndexEntry {
	type: 'artist' | 'album' | 'track' | 'compilation';
	name: string;
	slug: string;

	/** Compilation-release kind (compilation entries only). */
	kind?: CompilationKind;

	/** Album/track placement (albumSlug is the placement's parent album or
	 * compilation, not the track's own canonical album when it comes from
	 * a compilation). */
	artistSlug?: string;
	artistName?: string;
	albumSlug?: string;

	/** Comp-placement flag on track entries from compilations. */
	compilation?: boolean;
}
