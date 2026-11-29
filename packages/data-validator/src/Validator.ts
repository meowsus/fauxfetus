import path from 'path';
import { validateApeTags, validateFormat, validateSchema } from './checks';
import type { CheckOptions } from './decode';
import { checkDecodes, ffmpegAvailable } from './decode';
import { DecodeValidationError, describeDecodeFailure, describeDecodeNoise } from './errors';
import { printValidationReport } from './report';
import type { PathMetadataTuple, ValidationFailure, ValidationSummary } from './types';
import { findUnaccountedAudio, readAudioMetadata } from './walk';

export type { ValidationFailure, ValidationSummary };

export class Validator {
	private readPath = '';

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
			for (const check of [validateSchema, validateFormat, validateApeTags]) {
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

		for (const [index, tuple] of tuples.entries()) {
			const result = results[index];
			if (result === undefined) continue;
			const [relativePath] = tuple;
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

	/**
	 * Pretty-print a `ValidationSummary` to the console — see
	 * `printValidationReport`.
	 */
	static printReport(summary: ValidationSummary, readPath?: string, out: Console = console): void {
		printValidationReport(summary, readPath, out);
	}

	/**
	 * Instance convenience wrapper. Forwards to the static `printReport`
	 * with this validator's readPath.
	 */
	printReport(summary: ValidationSummary, out: Console = console): void {
		Validator.printReport(summary, this.readPath, out);
	}
}
