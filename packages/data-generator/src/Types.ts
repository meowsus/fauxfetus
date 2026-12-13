import type { IAudioMetadata } from '@fauxfetus/data-validator';

/**
 * Subset of `IAudioMetadata` actually consumed by the site's
 * `MetadataTable` component. The full metadata block (format, common,
 * native APEv2 tags) is large because the validator permits embedded
 * cover art as `Uint8Array` values inside `native.APEv2`, which
 * `JSON.stringify` then blows up into a 225 MB wall of `{"0":255,...}`.
 *
 * At generation time we collapse the per-track metadata down to just
 * the fields `MetadataTable` reads and write the result to
 * `static/data/track-metadata.json`, keyed by `audioUrl`. The catalog
 * (read by every page server load function) carries *no* metadata at
 * all — only the track page's server load function consults this
 * smaller sidecar. Adding a new field to `MetadataTable` is a
 * one-place change in `pruneTrackMetadata`.
 */
export interface PrunedMetadata {
	format: {
		container: string | undefined;
		codec: string | undefined;
		codecProfile: string | undefined;
		bitrate: number | undefined;
		sampleRate: number | undefined;
		numberOfChannels: number | undefined;
		duration: number | undefined;
		lossless: boolean | undefined;
	};
	common: {
		title: string | undefined;
		artist: string | undefined;
		album: string | undefined;
		track: { no: number | null; of: number | null } | undefined;
		disk: { no: number | null; of: number | null } | undefined;
	};
	/** String-valued APEv2 tags. Object-valued (cover art) tags are dropped. */
	native: { APEv2: { id: string; value: string }[] };
}

export type TrackMetadataLookup = Record<string, PrunedMetadata>;

export interface Track {
	slug: string;
	name: string;
	number: number | null;

	artistSlug: string;
	artistName: string;
	albumSlug: string;
	albumName: string;

	/** True when the track's audio lives under `_COMPS/` or `_SPLITS/` —
	 * i.e. the track belongs to a first-class Compilation release rather
	 * than an artist's own album. Used by site helpers to branch placement
	 * paths (comp tracks route under `/compilations/…`). */
	isCompilation: boolean;

	audioUrl: string;

	/** Playback attenuation in dB (≤ 0, 0.1 dB granularity): tracks measured
	 * louder than the generator's loudness ceiling (DataGenerator's
	 * Loudness module) are pulled down at play time through gapless-5's
	 * per-source gain; 0 = at/below the ceiling, untouched. Present on
	 * every track of a generated catalog; optional in the type so legacy
	 * pre-gain JSON plays at unity on the client. */
	gain?: number;

	metadata?: IAudioMetadata;
}

export interface Album {
	slug: string;
	name: string;

	artistSlug: string;
	artistName: string;

	tracks: Track[];
}

/** Top-level umbrella for comps and splits (one record per release, never
 * per-artist copies). `kind` comes from the audio tree directory:
 * `_COMPS/` → `compilation`, `_SPLITS/` → `split`. */
export type CompilationKind = 'compilation' | 'split';

export interface Compilation {
	slug: string;
	name: string;

	kind: CompilationKind;

	/** Every performing artist on the release, sorted The-stripped. */
	artists: { slug: string; name: string }[];

	/** The release's own tracklist, sorted by track number. Each track
	 * carries its true performing artist and `isCompilation: true`. */
	tracks: Track[];
}

/** An artist's appearance on a Compilation — the site renders these as
 * the artist page's "Appears on" section. */
export interface AppearsOn {
	slug: string;
	name: string;
	kind: CompilationKind;
}

export interface Artist {
	slug: string;
	name: string;

	albums: Album[];

	/** Comp/split releases this artist performs on, sorted The-stripped.
	 * Comp-only artists exist solely through this field (empty `albums`). */
	appearsOn: AppearsOn[];
}

/** Shape of `static/data/catalog.json`. First-class releases: every
 * comp/split exists once under `compilations`; artists never carry
 * duplicated copies of comp albums. */
export interface Catalog {
	artists: Artist[];
	compilations: Compilation[];
}

export type Recommendations = Record<string, string[]>;
