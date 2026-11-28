import type { IAudioMetadata } from 'music-metadata';
import path from 'path';
import { inspect } from 'util';
import { z } from 'zod';
import type { CheckOptions, DecodeCheckResult } from './decode';
import { checkDecodes, ffmpegAvailable } from './decode';
import type { PathMetadataTuple } from './types';
import { findUnaccountedAudio, readAudioMetadata } from './walk';

export interface ValidationFailure {
	path: string;
	error: Error;
}

export interface ValidationSummary {
	checked: number;
	/**
	 * Number of files that went through the ffmpeg decode pass. Absent on
	 * the synchronous metadata-only `validate` path (no decode runs there).
	 */
	decoded?: number;
	/**
	 * Files where ffmpeg decoded to completion (exit 0) but dropped damaged
	 * frames — playable audio with real frame damage. Non-gating: the
	 * report lists them, the exit code does not count them.
	 */
	decodeWarnings?: ValidationFailure[];
	failures: ValidationFailure[];
}

const stringify = (value: unknown) =>
	inspect(value, { depth: 3, colors: false, maxArrayLength: 50, maxStringLength: 500 });

class ValidationError extends Error {
	constructor(path: string, message: string, context?: unknown) {
		const suffix = context !== undefined ? `\n\nRelevant data:\n${stringify(context)}` : '';
		super(`${path}\n${message}${suffix}`);
	}
}

class SchemaValidationError extends ValidationError {
	constructor(path: string, error: z.ZodError, metadata: IAudioMetadata) {
		super(path, `Schema validation failed:\n${z.prettifyError(error)}`, {
			format: metadata.format,
			quality: metadata.quality,
			native: metadata.native
		});
	}
}

class FormatValidationError extends ValidationError {
	constructor(path: string, message: string, tagTypes: string[]) {
		super(path, `Format validation failed: ${message}`, tagTypes);
	}
}

class DecodeValidationError extends ValidationError {
	/**
	 * `kind` picks the bullet wording: the fatal tier is reported as a
	 * validation failure, the recoverable-damage tier as a warning.
	 */
	constructor(path: string, kind: 'failed' | 'warned', detail: string) {
		super(path, `Decode ${kind === 'failed' ? 'validation failed' : 'warning'}: ${detail}`);
	}
}

const stripFfmpegPrefix = (line: string) => line.replace(/^\[[^\]]*\]\s*/, '');

const excerptFfmpeg = (stderr: string, maxLines = 2) =>
	stderr
		.trim()
		.split('\n')
		.map(stripFfmpegPrefix)
		.filter(Boolean)
		.slice(0, maxLines)
		.join(' ┃ ')
		.slice(0, 300);

/** Fatal tier: the decoder gave up — the file does not survive a full decode. */
function describeDecodeFailure({ exitCode, stderr }: DecodeCheckResult): string {
	if (exitCode === null) {
		return `ffmpeg could not be run (${stderr.trim() || 'unknown error'})`;
	}

	const excerpt = excerptFfmpeg(stderr);

	return `ffmpeg exited ${exitCode}${excerpt ? `: ${excerpt}` : ''}`;
}

/** Warning tier: ffmpeg decoded the file by dropping the damaged frames. */
function describeDecodeNoise({ stderr }: DecodeCheckResult): string {
	return `recoverable frame damage — ffmpeg dropped frames while decoding: ${
		excerptFfmpeg(stderr, 1) || 'none recorded'
	}`;
}

class ApeTagValidationError extends ValidationError {
	constructor(path: string, message: string, apeTags: unknown[]) {
		super(path, `Tag validation failed: ${message}`, apeTags);
	}
}

const ValidMetadataSchema = z.object({
	format: z.object({
		tagTypes: z.array(z.string()).length(1)
	}),
	quality: z.object({
		warnings: z.array(z.any()).length(0)
	}),
	native: z.object({
		APEv2: z.array(
			z.object({
				id: z.string(),
				value: z.union([
					z.string(),
					// Embedded cover art
					z.object({
						description: z.string(),
						data: z.instanceof(Uint8Array)
					})
				])
			})
		)
	})
});

export class Validator {
	private readPath: string = '';

	constructor(readPath: string) {
		this.readPath = readPath;
	}

	/**
	 * Walk the audio directory, parse metadata, run the full validator —
	 * completeness gate plus full ffmpeg decode pass (one process per
	 * file under a bounded pool — see `validateDeep`). Collects every
	 * failure across every file (does not throw on first error). Returns
	 * `{ checked, decoded, failures }`.
	 */
	async run(checkOptions: CheckOptions = {}): Promise<ValidationSummary> {
		const tuples = await readAudioMetadata(this.readPath);
		return Validator.validateDeep(tuples, this.readPath, checkOptions);
	}

	/**
	 * Walk the audio directory, parse metadata, and run validation —
	 * metadata checks, the ffmpeg decode pass, and the completeness gate —
	 * all in one IO pass. Returns the walked tuples *and* a
	 * `ValidationSummary` so callers that are about to do something with
	 * the metadata (e.g. the data generator) can avoid a second walk.
	 * Never throws — undecodable audio shows up as failures, which is what
	 * keeps it out of the generated catalog; audio on disk that the walk
	 * did not ingest fails the same way.
	 */
	static async readAndValidate(
		readPath: string,
		checkOptions: CheckOptions = {}
	): Promise<{ tuples: PathMetadataTuple[]; summary: ValidationSummary }> {
		const tuples = await readAudioMetadata(readPath);
		const summary = await Validator.validateDeep(tuples, readPath, checkOptions);
		return { tuples, summary };
	}

	/**
	 * Validate pre-walked `path/metadata` tuples — schema, format, and tag
	 * checks only (synchronous, no audio decoding). The walk-based entry
	 * points (`run`, `readAndValidate`, `validateDeep`) additionally run
	 * the ffmpeg decode pass that catches files browsers cannot decode.
	 *
	 * Collects every failure across every file. Never throws — callers that
	 * want a hard fail-fast gate should `throw summary.failures[0].error`
	 * themselves.
	 */
	static validate(tuples: PathMetadataTuple[]): ValidationSummary {
		const failures: ValidationFailure[] = [];

		for (const [path, metadata] of tuples) {
			for (const check of [
				Validator.validateSchema,
				Validator.validateFormat,
				Validator.validateApeTags
			]) {
				try {
					check(path, metadata);
				} catch (error) {
					failures.push({
						path,
						error: error instanceof Error ? error : new Error(String(error))
					});
				}
			}
		}

		return { checked: tuples.length, failures };
	}

	/**
	 * Validate pre-walked tuples with the metadata checks *plus* a full
	 * ffmpeg decode pass — every file is demuxed and decoded end to end.
	 * `readPath` resolves the relative tuple paths to absolute paths for
	 * the ffmpeg spawn; `checkOptions` carries the concurrency cap and the
	 * optional progress hook (see `CheckOptions`).
	 *
	 * music-metadata tolerates files browsers reject (2026-11-27: a
	 * mid-file-corrupt MP3 parsed cleanly but Chrome failed it with
	 * MEDIA_ELEMENT_ERROR) — the decode pass is the gate against undecodable
	 * audio reaching the catalog, in two tiers from that sweep's evidence:
	 * a NON-zero ffmpeg exit (decoder gave up) is the loud-fail gate —
	 * that class contains the car-incident file Chrome rejected outright.
	 * Error-level output on a zero exit means ffmpeg dropped damaged frames
	 * and kept going — real damage, but the audio plays (~13% of the legacy
	 * catalog); those land in `decodeWarnings` instead of `failures`, so
	 * the pipeline keeps working while the content owner re-rips on their
	 * own schedule. A missing ffmpeg binary is reported as a single
	 * actionable failure rather than failing silently open.
	 *
	 * Also runs the completeness gate: audio files present on disk but not
	 * ingested by the walk (non-mp3 audio inside the corpus tree, e.g. an
	 * `.m4a` someone dropped in) are fatal failures — they would otherwise
	 * silently vanish from the generated catalog.
	 *
	 * Collects every failure across every file. Never throws.
	 */
	static async validateDeep(
		tuples: PathMetadataTuple[],
		readPath: string,
		checkOptions: CheckOptions = {}
	): Promise<ValidationSummary> {
		const failures = Validator.validate(tuples).failures;

		// Completeness gate: anything audio-shaped on disk that the walk did
		// not ingest would otherwise silently vanish from the catalog (the
		// 2026-11-28 class of bug — a wrong-cased `.MP3` skipped untouched by
		// the old case-sensitive filter). The walk ingests every `*.mp3` now,
		// case-insensitively, so anything caught here is a non-mp3 audio file
		// parked in the corpus tree. Fail loudly, naming every file.
		const ingestedLower = new Set(tuples.map(([relativePath]) => relativePath.toLowerCase()));
		for (const relativePath of await findUnaccountedAudio(readPath, ingestedLower)) {
			failures.push({
				path: relativePath,
				error: new Error(
					`Audio file on disk is not ingested by the walk (only *.mp3 files enter the catalog). ` +
						`Convert it to mp3, or move it under _RETIRED/_DAMAGED if it is not catalog content, then re-run.`
				)
			});
		}

		if (!ffmpegAvailable()) {
			failures.push({
				path: '(ffmpeg)',
				error: new Error(
					'ffmpeg is not available on PATH — decode validation requires it. Install ffmpeg (e.g. `apt install ffmpeg`, `brew install ffmpeg`) and re-run.'
				)
			});
			return { checked: tuples.length, decoded: 0, decodeWarnings: [], failures };
		}

		const absPaths = tuples.map(([relativePath]) => path.join(readPath, relativePath));
		const results = await checkDecodes(absPaths, checkOptions);
		const decodeWarnings: ValidationFailure[] = [];

		for (const [index, result] of results.entries()) {
			const [relativePath] = tuples[index];
			if (result.ok) {
				if (result.stderr !== '') {
					// ffmpeg finished (exit 0) but dropped damaged frames along the
					// way — playable audio, tracked as a non-gating warning tier
					decodeWarnings.push({
						path: relativePath,
						error: new DecodeValidationError(relativePath, 'warned', describeDecodeNoise(result))
					});
				}
				continue;
			}
			failures.push({
				path: relativePath,
				error: new DecodeValidationError(relativePath, 'failed', describeDecodeFailure(result))
			});
		}

		return { checked: tuples.length, decoded: results.length, decodeWarnings, failures };
	}

	private static validateSchema(path: string, metadata: IAudioMetadata): void {
		const result = ValidMetadataSchema.safeParse(metadata);

		if (!result.success) {
			throw new SchemaValidationError(path, result.error, metadata);
		}
	}

	private static validateFormat(path: string, metadata: IAudioMetadata): void {
		const { tagTypes } = metadata.format;

		if (tagTypes[0] !== 'APEv2') {
			throw new FormatValidationError(path, `Wrong tagType (found ${tagTypes[0]})`, tagTypes);
		}
	}

	private static validateApeTags(path: string, metadata: IAudioMetadata): void {
		// The Zod schema in `validateSchema` declares `APEv2` as a required
		// array, so this branch is structurally unreachable when both
		// checks run in order. Guard anyway: a malformed file may slip
		// through if the schema ever loosens, and a clear validation error
		// is better than a `Cannot read properties of undefined` crash.
		const tags = metadata.native.APEv2;
		if (!Array.isArray(tags)) {
			throw new ApeTagValidationError(path, 'APEv2 tags missing or malformed', []);
		}

		const album = tags.filter((item) => item.id === 'ALBUM');

		if (!album) {
			throw new ApeTagValidationError(path, 'No album name', tags);
		}

		if (album.length > 1) {
			throw new ApeTagValidationError(path, 'Too many albums', tags);
		}

		if (typeof album[0].value !== 'string') {
			throw new ApeTagValidationError(path, 'Album name not a string', tags);
		}

		const artist = tags.filter((item) => item.id === 'ARTIST');

		if (!artist) {
			throw new ApeTagValidationError(path, 'No artist name', tags);
		}

		if (artist.length > 1) {
			throw new ApeTagValidationError(path, 'Too many artists', tags);
		}

		if (typeof artist[0].value !== 'string') {
			throw new ApeTagValidationError(path, 'Artist name not a string', tags);
		}

		const title = tags.filter((item) => item.id === 'TITLE');

		if (!title) {
			throw new ApeTagValidationError(path, 'Not track title', tags);
		}

		if (title.length > 1) {
			throw new ApeTagValidationError(path, 'Too many track titles', tags);
		}

		if (typeof title[0].value !== 'string') {
			throw new ApeTagValidationError(path, 'Track title not a string', tags);
		}

		const compilation = tags.filter((item) => item.id === 'COMPILATION');

		if (compilation.length > 1) {
			throw new ApeTagValidationError(path, 'Too many compilation entries', tags);
		} else if (compilation.length === 1 && typeof compilation[0].value !== 'string') {
			throw new ApeTagValidationError(path, 'Compilation value not a string', tags);
		}

		const composer = tags.filter((item) => item.id === 'COMPOSER');

		if (composer.length === 0) {
			throw new ApeTagValidationError(path, 'No composer', tags);
		}

		for (const item of composer) {
			if (typeof item.value !== 'string') {
				throw new ApeTagValidationError(path, 'Composer not a string', tags);
			}
		}
	}

	/**
	 * Pretty-print a `ValidationSummary` to the console. Use `console.log`
	 * for the success path and `console.error` for the failure path so the
	 * latter is easy to redirect to logs.
	 *
	 * `readPath` is only used to format the "no files found" message; pass
	 * it when `summary.checked === 0` and you want a helpful context line,
	 * otherwise it can be omitted.
	 */
	static printReport(summary: ValidationSummary, readPath?: string, out: Console = console): void {
		const { checked, failures, decodeWarnings } = summary;

		if (checked === 0 && failures.length === 0) {
			out.log(`No .mp3 files found in ${readPath ?? '(unknown path)'} — nothing to validate.`);
			return;
		}

		if (failures.length === 0) {
			const clean =
				typeof summary.decoded === 'number' && (decodeWarnings?.length ?? 0) === 0
					? ' — all decoded cleanly by ffmpeg'
					: '';
			out.log(`✓ Validated ${checked} track${checked === 1 ? '' : 's'}${clean}.`);
		} else {
			const grouped = new Map<string, Error[]>();
			for (const { path: filePath, error } of failures) {
				if (!grouped.has(filePath)) grouped.set(filePath, []);
				grouped.get(filePath)!.push(error);
			}

			out.error(
				`✗ Found ${failures.length} error${failures.length === 1 ? '' : 's'} across ${grouped.size} file${grouped.size === 1 ? '' : 's'}:`
			);
			for (const [filePath, fileErrors] of grouped) {
				out.error(`\n  ${filePath}`);
				for (const error of fileErrors) {
					// `ValidationError` prepends the file path as the first line of
					// `error.message`, but we already print it as the group header
					// above — drop the duplicate so it doesn't eat the line budget.
					// Without this, `Schema validation failed:` would be the only line
					// shown and the actual Zod error (which lives on the *next* line)
					// would be cut off, producing a blank-looking report.
					const lines = error.message.split('\n');
					if (lines[0] === filePath) lines.shift();
					const message = lines.join('\n    ');
					out.error(`    - ${message}`);
				}
			}
		}

		if (decodeWarnings && decodeWarnings.length > 0) {
			const n = decodeWarnings.length;
			out.warn(
				`⚠ ${n} track${n === 1 ? '' : 's'} decode with recoverable frame errors — ffmpeg dropped the damaged frames, so the audio plays, but the damage is real (re-rip candidates):`
			);
			for (const { path: filePath, error } of decodeWarnings) {
				const lines = error.message.split('\n');
				if (lines[0] === filePath) lines.shift();
				out.warn(`\n  ${filePath}\n    - ${lines.join('\n    ')}`);
			}
		}
	}

	/**
	 * Instance convenience wrapper. Forwards to the static `printReport`
	 * with this validator's readPath.
	 */
	printReport(summary: ValidationSummary, out: Console = console): void {
		Validator.printReport(summary, this.readPath, out);
	}
}
