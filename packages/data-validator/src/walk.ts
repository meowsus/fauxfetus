import fs from 'fs-extra';
import klaw from 'klaw';
import { parseBuffer, type IAudioMetadata } from 'music-metadata';
import path from 'path';

const SKIP_DIR_PATTERN = /^(?:_RETIRED|_DAMAGED)/;

/**
 * Audio-shaped extensions the completeness sweep looks for. The walk only
 * ingests `.mp3` (case-insensitive); anything else in this list found in
 * the corpus tree is reported as unaccounted so it can't silently vanish.
 */
const AUDIO_EXTENSIONS = new Set([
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

		const extension = path.extname(relativePath).toLowerCase();
		if (!AUDIO_EXTENSIONS.has(extension)) continue;
		if (ingested.has(relativePath.toLowerCase())) continue;

		unaccounted.push(relativePath);
	}

	// Code-unit comparator on purpose: localeCompare varies by environment,
	// and path ordering should not depend on the build machine's locale.
	return unaccounted.sort((a, b) => {
		if (a < b) return -1;
		if (a > b) return 1;
		return 0;
	});
}
