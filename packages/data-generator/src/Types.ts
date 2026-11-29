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
	native: { APEv2: Array<{ id: string; value: string }> };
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

	isCompilation: boolean;

	audioUrl: string;
	metadata?: IAudioMetadata;
}

export interface Album {
	slug: string;
	name: string;

	artistSlug: string;
	artistName: string;

	tracks: Track[];

	isCompilation: boolean;
}

export interface Artist {
	slug: string;
	name: string;

	albums: Album[];
}

export type Recommendations = Record<string, string[]>;
