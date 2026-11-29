import type { IAudioMetadata, PathMetadataTuple } from '@fauxfetus/data-validator';
import { apev2Tags } from './CatalogBuilder';
import type { PrunedMetadata, TrackMetadataLookup } from './Types';

/**
 * Collapse a single track's `IAudioMetadata` down to the fields the
 * site's `MetadataTable` component actually renders. Anything not
 * listed here is dead weight on the wire and on disk. Cover art
 * (`{ description, data: Uint8Array }` shapes inside `native.APEv2`)
 * is dropped — it's not displayed and it's the bulk of the bloat.
 */
export function pruneTrackMetadata(metadata: IAudioMetadata): PrunedMetadata {
	const nativeApev2 = apev2Tags(metadata).filter(
		(tag): tag is { id: string; value: string } => typeof tag.value === 'string'
	);

	const trackNo = metadata.common.trackNumber ?? null;
	const trackOf = metadata.common.trackTotal ?? null;
	const diskNo = metadata.common.discNumber ?? null;
	const diskOf = metadata.common.discTotal ?? null;

	return {
		format: {
			container: metadata.format.container,
			codec: metadata.format.codec,
			codecProfile: metadata.format.codecProfile,
			bitrate: metadata.format.bitrate,
			sampleRate: metadata.format.sampleRate,
			numberOfChannels: metadata.format.numberOfChannels,
			duration: metadata.format.duration,
			lossless: metadata.format.lossless
		},
		common: {
			title: metadata.common.title,
			artist: metadata.common.artist,
			album: metadata.common.album,
			track: trackNo != null || trackOf != null ? { no: trackNo, of: trackOf } : undefined,
			disk: diskNo != null || diskOf != null ? { no: diskNo, of: diskOf } : undefined
		},
		native: { APEv2: nativeApev2 }
	};
}

/** Key the pruned block by `audioUrl` — the shape `track-metadata.json`
 * writes and the site's track-page load function reads. Compilation
 * tracks' audioUrls are distinct from regular placements, so a single
 * flat lookup over both partitions is collision-free. */
export function buildTrackMetadataLookup(
	regular: PathMetadataTuple[],
	compilations: PathMetadataTuple[]
): TrackMetadataLookup {
	const lookup: TrackMetadataLookup = {};

	for (const [audioUrl, metadata] of regular) {
		lookup[audioUrl] = pruneTrackMetadata(metadata);
	}
	for (const [audioUrl, metadata] of compilations) {
		lookup[audioUrl] = pruneTrackMetadata(metadata);
	}

	return lookup;
}
