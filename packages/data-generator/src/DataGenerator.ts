import { ApeTag, Validator, type PathMetadataTuple } from '@fauxfetus/data-validator';
import fs from 'fs-extra';
import path from 'path';
import {
	backfillCompilations,
	buildCatalog,
	buildCatalogJson,
	buildMetadataDictionary,
	metadataToTrack,
	sortCatalog,
	type MetadataDictionary
} from './CatalogBuilder';
import { Freshness, MANIFEST_FILENAME } from './Freshness';
import { buildComposerSets, buildRecommendations } from './Recommendations';
import type { SearchIndexFile } from './SearchIndex';
import { buildTrackMetadataLookup } from './TrackMetadata';
import type { Artist } from './Types';

export type { PathMetadataTuple };

export class DataGenerator {
	private readPath: string = '';
	private writePath: string = '';

	private mp3Metadata: PathMetadataTuple[] = [];
	private compilationsMp3Metadata: PathMetadataTuple[] = [];

	private metadataDictionary: MetadataDictionary = {};
	private catalog: Artist[] = [];

	private constructor(readPath: string, writePath: string) {
		this.readPath = readPath;
		this.writePath = writePath;
	}

	/**
	 * Build a DataGenerator. The audio directory at `readPath` is validated
	 * as a prerequisite — if any file is malformed, the full failure report
	 * is printed and an error is thrown before any instance is returned.
	 * Use this instead of `new DataGenerator(...)` (the constructor is
	 * private) so the prerequisite check is unavoidable.
	 */
	static async create(readPath: string, writePath: string): Promise<DataGenerator> {
		const { tuples, summary } = await Validator.readAndValidate(readPath);

		if (summary.failures.length > 0) {
			Validator.printReport(summary, readPath);

			const fileCount = new Set(summary.failures.map((f) => f.path)).size;
			throw new Error(
				`Cannot generate data: ${summary.failures.length} validation error(s) across ${fileCount} file(s). ` +
					`Run \`pnpm data:validate\` for full details.`
			);
		}

		const generator = new DataGenerator(readPath, writePath);

		// Partition the validated tuples. Safe to read APEv2 directly here
		// because the validator already verified the structure.
		for (const [relativePath, metadata] of tuples) {
			const isCompilation = metadata.native.APEv2.some((item) => item.id === ApeTag.Compilation);
			(isCompilation ? generator.compilationsMp3Metadata : generator.mp3Metadata).push([
				relativePath,
				metadata
			]);
		}

		return generator;
	}

	private async ensurePathsExist(): Promise<void> {
		try {
			await fs.ensureDir(this.readPath);
			await fs.ensureDir(this.writePath);
		} catch (error) {
			console.error('Error ensuring directory:', error);
			process.exit(1);
		}
	}

	private async emptyWritePath(): Promise<void> {
		await fs.emptyDir(this.writePath);
	}

	/**
	 * Append the freshness manifest after every successful generation:
	 * a stat-only snapshot of the ingested audio (no metadata parsing,
	 * no ffmpeg) that Freshness diffs against the corpus so pipeline
	 * stages running the if-stale mode can skip the expensive
	 * validation sweep entirely when nothing changed. Timestamp-free and
	 * sorted, so identical corpora produce byte-identical manifests.
	 */
	private async writeAudioManifest(): Promise<void> {
		const files = await Freshness.buildManifest(this.readPath);
		await fs.writeJson(path.join(this.writePath, MANIFEST_FILENAME), files);
	}

	private async sortMp3MetadataByPath(): Promise<void> {
		this.mp3Metadata.sort((a, b) => {
			return a[0].localeCompare(b[0]);
		});

		this.compilationsMp3Metadata.sort((a, b) => {
			return a[0].localeCompare(b[0]);
		});
	}

	private async writeCatalogJson(): Promise<void> {
		await fs.writeJson(path.join(this.writePath, 'catalog.json'), buildCatalogJson(this.catalog));
	}

	private async writeTrackMetadataJson(): Promise<void> {
		await fs.writeJson(
			path.join(this.writePath, 'track-metadata.json'),
			buildTrackMetadataLookup(this.mp3Metadata, this.compilationsMp3Metadata)
		);
	}

	private async writeTracksJson(): Promise<void> {
		const tracks = [...this.mp3Metadata, ...this.compilationsMp3Metadata].map(
			([audioUrl, metadata]) => metadataToTrack(audioUrl, metadata, true)
		);

		await fs.writeJson(path.join(this.writePath, 'tracks.json'), tracks);
	}

	/**
	 * Lean client-side search index for the global header search, nested
	 * artist → album → track (each name/slug serialized once). Already
	 * sorted (catalog sorting ran before this), so client-side inflation
	 * and filtering can take the top matches without re-ranking.
	 */
	private async writeSearchIndexJson(): Promise<void> {
		const file: SearchIndexFile = this.catalog.map((artist) => ({
			type: 'artist',
			name: artist.name,
			slug: artist.slug,
			albums: artist.albums.map((album) => ({
				type: 'album',
				name: album.name,
				slug: album.slug,
				tracks: album.tracks.map((track) => ({
					type: 'track',
					name: track.name,
					slug: track.slug,
					...(track.artistSlug !== artist.slug && {
						artistSlug: track.artistSlug,
						artistName: track.artistName
					})
				}))
			}))
		}));

		await fs.writeJson(path.join(this.writePath, 'search-index.json'), file);
	}

	private async writeRecommendationsJson(): Promise<void> {
		const composerSets = buildComposerSets(this.catalog);
		const graph = buildRecommendations(composerSets);

		await fs.writeJson(path.join(this.writePath, 'recommendations.json'), graph);
	}

	async run(): Promise<void> {
		await this.ensurePathsExist();
		await this.emptyWritePath();
		await this.sortMp3MetadataByPath();
		this.metadataDictionary = buildMetadataDictionary(this.mp3Metadata);
		await backfillCompilations(this.compilationsMp3Metadata, this.metadataDictionary);
		this.catalog = buildCatalog(this.metadataDictionary);
		sortCatalog(this.catalog);
		await this.writeCatalogJson();
		await this.writeTrackMetadataJson();
		await this.writeTracksJson();
		await this.writeSearchIndexJson();
		await this.writeRecommendationsJson();
		await this.writeAudioManifest();
	}
}
