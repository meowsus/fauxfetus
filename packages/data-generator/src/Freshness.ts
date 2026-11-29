import { listAudioInventory, type AudioInventoryEntry } from '@fauxfetus/data-validator';
import fs from 'fs-extra';
import path from 'path';

/**
 * Name of the manifest `DataGenerator.run()` appends to its write
 * directory after every successful generation. Deliberately dot-prefixed
 * (not page-consumable data) and timestamp-free (two identical runs
 * produce byte-identical files). Lives next to the catalog it vouches
 * for; `scripts/lib/ship.sh` prunes it from the build so it never
 * reaches the live site.
 */
export const MANIFEST_FILENAME = '.audio-manifest.json';

export interface FreshnessReport {
	/** True only when disk audio matches the manifest exactly. */
	fresh: boolean;
	/** Manifest absent at scan time (fresh checkout, pre-manifest generate). */
	manifestMissing: boolean;
	manifestPath: string;
	audioPath: string;
	/** Number of ingested mp3s found on disk at scan time. */
	audioFiles: number;
	added: string[];
	removed: string[];
	changed: string[];
	/**
	 * Audio-shaped files the walk contract would reject (only `*.mp3`
	 * enters the catalog). Any of these forces a full generate so the
	 * Validator's fatal completeness gate is what names them.
	 */
	unaccountedAudio: string[];
}

/**
 * Cheap staleness gate between the audio corpus and the last successful
 * `data:generate` run. The full pipeline deep-checks audio (metadata
 * parse plus the ffmpeg decode sweep — tens of seconds); this class
 * answers the narrower question "did the audio on disk change since the
 * last generate?" with a single stat-only walk and no metadata parsing,
 * so `--if-stale` callers (scripts/lib/preflight.sh) never pay the
 * sweep for unchanged audio.
 *
 * Compare keys are lowercased paths: case churn on disk must not read
 * as phantom drift, while a real rename still counts (size/mtime or
 * addition on the new name).
 */
export class Freshness {
	private readonly manifestPath: string;

	constructor(
		readonly audioPath: string,
		readonly dataPath: string
	) {
		this.manifestPath = path.join(dataPath, MANIFEST_FILENAME);
	}

	/**
	 * Walk the audio directory once and diff it against the manifest.
	 * A missing manifest (fresh checkout, or `data:generate` has never
	 * run on this machine) is drift by definition: report it as a full
	 * regenerate with no per-file details.
	 */
	async scan(): Promise<FreshnessReport> {
		const { files, unaccountedAudio } = await listAudioInventory(this.audioPath);
		const manifest = await Freshness.readManifest(this.manifestPath);

		const report: FreshnessReport = {
			fresh: false,
			manifestMissing: manifest === null,
			manifestPath: this.manifestPath,
			audioPath: this.audioPath,
			audioFiles: files.length,
			added: [],
			removed: [],
			changed: [],
			unaccountedAudio
		};

		if (manifest === null) return report;

		const manifestByPath = new Map(manifest.map((entry) => [entry.path.toLowerCase(), entry]));
		const diskByPath = new Map(files.map((entry) => [entry.path.toLowerCase(), entry]));

		for (const [key, disk] of diskByPath) {
			const previous = manifestByPath.get(key);
			if (!previous) {
				report.added.push(disk.path);
			} else if (previous.size !== disk.size || previous.mtimeMs !== disk.mtimeMs) {
				report.changed.push(disk.path);
			}
		}

		for (const [key, previous] of manifestByPath) {
			if (!diskByPath.has(key)) report.removed.push(previous.path);
		}

		// Code-unit comparator on purpose: localeCompare varies by
		// environment, and path ordering should not depend on locale.
		const sort = (list: string[]) =>
			list.sort((a, b) => {
				if (a < b) return -1;
				if (a > b) return 1;
				return 0;
			});
		sort(report.added);
		sort(report.removed);
		sort(report.changed);

		report.fresh =
			report.added.length === 0 &&
			report.removed.length === 0 &&
			report.changed.length === 0 &&
			report.unaccountedAudio.length === 0;

		return report;
	}

	/** Stat-only inventory snapshot taken after a successful generate. */
	static async buildManifest(audioPath: string): Promise<AudioInventoryEntry[]> {
		const { files } = await listAudioInventory(audioPath);
		return files;
	}

	/**
	 * Absent, unreadable, or malformed manifest reads as null — never
	 * throws. A corrupt manifest drifts in the safe direction: full
	 * generate, never a skipped one.
	 */
	private static async readManifest(manifestPath: string): Promise<AudioInventoryEntry[] | null> {
		try {
			const manifest: unknown = await fs.readJson(manifestPath);
			const plausible = Array.isArray(manifest) && manifest.every(isPlausibleAudioInventoryEntry);
			return plausible ? manifest : null;
		} catch {
			return null;
		}
	}
}

/** Runtime shape check for one manifest row (path/size/mtimeMs). */
const isPlausibleAudioInventoryEntry = (entry: unknown): entry is AudioInventoryEntry => {
	if (typeof entry !== 'object' || entry === null) return false;
	const record = entry as Record<string, unknown>;
	return (
		typeof record['path'] === 'string' &&
		typeof record['size'] === 'number' &&
		typeof record['mtimeMs'] === 'number'
	);
};

export type { AudioInventoryEntry };
