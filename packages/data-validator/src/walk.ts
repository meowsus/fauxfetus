import fs from 'fs-extra';
import klaw from 'klaw';
import { parseBuffer, type IAudioMetadata } from 'music-metadata';
import path from 'path';

export const SKIP_DIR_PATTERN = /^(?:_RETIRED|_DAMAGED)/;

/**
 * Audio-shaped extensions the completeness sweep looks for. The walk only
 * ingests `.mp3` (case-insensitive); anything else in this list found in
 * the corpus tree is reported as unaccounted so it can't silently vanish.
 */
export const AUDIO_EXTENSIONS = new Set([
	'.mp3',
	'.m4a',
	'.m4b',
	'.mp4',
	'.aac',
	'.wav',
	'.flac',
	'.ogg',
	'.oga',
	'.opus',
	'.wma',
	'.aiff',
	'.aif'
]);

/** One stat-fact entry of the audio inventory (see `listAudioInventory`). */
export interface AudioInventoryEntry {
	/** Corpus-relative path, original case preserved. */
	path: string;
	size: number;
	mtimeMs: number;
}

/** Both halves of the walk contract in one pass (see `listAudioInventory`). */
export interface AudioInventory {
	files: AudioInventoryEntry[];
	unaccountedAudio: string[];
}

/** Ingestion predicate: `*.mp3` matched case-insensitively (see module doc). */
export function isMp3Path(relativePath: string): boolean {
	return relativePath.toLowerCase().endsWith('.mp3');
}

/**
 * Audio-shaped predicate: any extension the completeness sweep would flag
 * (including `.mp3`). Non-audio files (e.g. notes.txt) never count.
 */
export function isAudioPath(relativePath: string): boolean {
	return AUDIO_EXTENSIONS.has(path.extname(relativePath).toLowerCase());
}

/**
 * Walk `readPath` for `.mp3` files (extension matched case-insensitively,
 * skipping `_RETIRED` and `_DAMAGED` directories) and parse metadata.
 * Returns the raw tuples so callers can do something other than validate
 * (e.g. generate catalog data from the same source).
 *
 * Case-insensitive matching exists because a wrong-cased extension
 * (`track.MP3`) used to be silently skipped here: the file was healthy,
 * the catalog just never saw it. Anything that still sneaks past (a
 * non-mp3 audio file parked in the tree) is caught by
 * `findUnaccountedAudio`, which the Validator runs as a fatal gate.
 */
export async function readAudioMetadata(
	readPath: string
): Promise<[audioUrl: string, metadata: IAudioMetadata][]> {
	await fs.ensureDir(readPath);

	const tuples: [audioUrl: string, metadata: IAudioMetadata][] = [];

	for await (const file of klaw(readPath)) {
		const relativePath = path.relative(readPath, file.path);

		if (!relativePath.toLowerCase().endsWith('.mp3')) continue;
		if (SKIP_DIR_PATTERN.test(relativePath)) continue;

		const buffer = await fs.readFile(file.path);
		const metadata = await parseBuffer(buffer, { mimeType: 'audio/mpeg' });

		tuples.push([relativePath, metadata]);
	}

	return tuples;
}

const codeUnitCompare = (a: string, b: string) => {
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
};

/**
 * Walk `readPath` and classify every file against the walk contract —
 * without parsing any metadata. This is the fast half of the contract:
 *
 * - `files` — every ingested `.mp3` (case-insensitive, skipping
 *   `_RETIRED`/`_DAMAGED`) plus cheap stat facts (size, mtimeMs),
 *   used for the freshness manifest (`Freshness` in
 *   `@fauxfetus/data-generator`) so pipeline stages can skip the
 *   expensive validation sweep when audio has not drifted.
 * - `unaccountedAudio` — every audio-shaped file the walk would NOT
 *   ingest, i.e. the completeness sweep's findings for an empty
 *   ingested set.
 */
export async function listAudioInventory(readPath: string): Promise<AudioInventory> {
	await fs.ensureDir(readPath);

	const files: AudioInventoryEntry[] = [];
	const unaccountedAudio: string[] = [];

	for await (const file of klaw(readPath)) {
		if (!file.stats?.isFile()) continue;

		const relativePath = path.relative(readPath, file.path);

		if (SKIP_DIR_PATTERN.test(relativePath)) continue;

		if (isMp3Path(relativePath)) {
			files.push({
				path: relativePath,
				size: file.stats.size,
				mtimeMs: Math.round(file.stats.mtimeMs)
			});
		} else if (isAudioPath(relativePath)) {
			unaccountedAudio.push(relativePath);
		}
	}

	// Code-unit comparator on purpose: localeCompare varies by environment,
	// and path ordering should not depend on the build machine's locale.
	files.sort((a, b) => codeUnitCompare(a.path, b.path));
	unaccountedAudio.sort(codeUnitCompare);

	return { files, unaccountedAudio };
}

/**
 * Walk `readPath` and return every plausible audio file that the walk did
 * NOT ingest (case-insensitive comparison against `ingested`, same
 * `_RETIRED`/`_DAMAGED` exclusions). This is the completeness half of the
 * contract: a file landing in the corpus tree with an audio extension the
 * pipeline ignores is a catalog hole waiting to happen — the Validator
 * turns these into fatal failures so the build names them instead of
 * quietly shipping a smaller catalog.
 */
export async function findUnaccountedAudio(
	readPath: string,
	ingested: ReadonlySet<string>
): Promise<string[]> {
	await fs.ensureDir(readPath);

	const unaccounted: string[] = [];

	for await (const file of klaw(readPath)) {
		if (!file.stats?.isFile()) continue;

		const relativePath = path.relative(readPath, file.path);

		if (SKIP_DIR_PATTERN.test(relativePath)) continue;

		if (!isAudioPath(relativePath)) continue;
		if (ingested.has(relativePath.toLowerCase())) continue;

		unaccounted.push(relativePath);
	}

	// Code-unit comparator on purpose: localeCompare varies by environment,
	// and path ordering should not depend on the build machine's locale.
	return unaccounted.sort(codeUnitCompare);
}
