import {
	ffmpegAvailable,
	listAudioInventory,
	type AudioInventoryEntry
} from '@fauxfetus/data-validator';
import { spawn } from 'child_process';
import fs from 'fs-extra';
import os from 'os';
import path from 'path';

/**
 * One-sided loudness normalization, measured at data-generation time:
 * every catalog track gets an EBU R128 integrated loudness (ffmpeg
 * `ebur128`, LUFS) from a spawned decode sweep. Tracks louder than
 * `LOUDNESS_CEILING_LUFS` are serialized with a negative `gain` (dB) that
 * the player applies through gapless-5's per-source gain at playback; at
 * or below the ceiling the gain is 0 — a quiet master plays untouched.
 * Attenuation-only by construction: `audio.volume` is spec-clamped to
 * [0, 1] and playback runs pure HTML5 audio, so there is no boost path.
 * No audio file is ever re-encoded or re-tagged — the sweep only reads
 * the corpus; the whole mechanism is generated JSON plus a playback-side
 * multiplier. The expensive decode lives in generate (`data:measure`).
 */
export const LOUDNESS_CACHE_FILENAME = '.loudness-cache.json';

/**
 * The loudness ceiling, integrated LUFS, in exactly one place: serialized
 * gains are `min(0, round((ceiling - integrated) × 10) / 10)` dB. Changing
 * this later costs one cache-warm `pnpm data:generate` — measurements are
 * cached raw, so the ceiling is never baked into the cache.
 */
export const LOUDNESS_CEILING_LUFS = -14;

/** ffmpeg ebur128 summary numbers for one file. The cache stores raw
 * values only — gains are applied downstream, at serialization time. */
export interface LoudnessMeasurement {
	/** Integrated loudness, LUFS (ffmpeg floors silence at -70.0). */
	i: number;
	/** Loudness range, LU. */
	lra: number;
	/** True peak, dBFS — `null` for digital silence (-inf, which JSON
	 * cannot round-trip). Cache-only; gains use the integrated value. */
	peak: number | null;
}

/** Cache row: the raw measurement plus the stat facts that key it. */
export interface LoudnessCacheEntry extends LoudnessMeasurement {
	mtimeMs: number;
	size: number;
}

/** Stat-keyed measurement cache keyed by corpus-relative path — the same
 * identifier as `Track.audioUrl`. Same lifecycle as the audio manifest:
 * read before `emptyWritePath()`, rewritten after generation, pruned from
 * the build (`ship.sh`) and the service-worker install set. */
export type LoudnessCache = Record<string, LoudnessCacheEntry>;

/** Result of one corpus sweep (measurePool returns this minus `cache`). */
export interface LoudnessSweep {
	/** Measurement per corpus file, keyed by audioUrl. */
	measurements: Map<string, LoudnessMeasurement>;
	/** Stat-fresh cache for the whole corpus (stale files re-measured,
	 * removed files pruned), ready to persist. */
	cache: LoudnessCache;
	/** Files measured this run (cache misses). */
	measured: string[];
	/** New measurements that carried ffmpeg error output on a zero exit —
	 * recoverable damage, tolerated upstream; the measurement stands. */
	damaged: string[];
}

/** Loudness numbers for a generate run summary. */
export interface LoudnessSummary {
	/** Tracks attenuated at the ceiling (gain < 0). */
	attenuated: number;
	/** Cache hits. */
	cached: number;
	/** New measurements with tolerated, recoverable frame damage. */
	damaged: number;
	/** Corpus files covered by the sweep. */
	files: number;
	/** Loudest integrated loudness in the corpus, LUFS. */
	loudest: number;
	/** Most negative gain (dB, ≤ 0), 0 when nothing is attenuated. */
	maxAttenuation: number;
	/** Files actually measured this run. */
	measured: number;
	/** Median integrated loudness, LUFS. */
	median: number;
}

/**
 * Serialized `gain` for one measured track: min(0, ceiling − integrated)
 * dB at 0.1 dB granularity; at or below the ceiling the gain is 0.
 */
export function gainForLoudness(
	integratedLufs: number,
	ceilingLufs: number = LOUDNESS_CEILING_LUFS
): number {
	const gain = Math.min(0, Math.round((ceilingLufs - integratedLufs) * 10) / 10);
	return gain === 0 ? 0 : gain; // normalize -0
}

/** Impact preview at one hypothetical ceiling: how many of `values` are
 * attenuated and how hard (max pull in dB). The measure CLI uses it to
 * compare candidate ceilings against the real distribution. */
export function ceilingImpactAt(
	values: readonly number[],
	ceilingLufs: number
): { attenuated: number; maxAttenuation: number } {
	let attenuated = 0;
	let maxAttenuation = 0;
	for (const value of values) {
		const gain = gainForLoudness(value, ceilingLufs);
		if (gain < 0) {
			attenuated += 1;
			maxAttenuation = Math.min(maxAttenuation, gain);
		}
	}
	return { attenuated, maxAttenuation };
}

/** Run summary over a finished sweep: cache stats plus the ceiling's
 * effect on the real corpus. */
export function summarizeLoudness(
	sweep: LoudnessSweep,
	ceilingLufs: number = LOUDNESS_CEILING_LUFS
): LoudnessSummary {
	const values = [...sweep.measurements.values()].map((measurement) => measurement.i);
	values.sort((a, b) => a - b);
	const { attenuated, maxAttenuation } = ceilingImpactAt(values, ceilingLufs);
	return {
		attenuated,
		cached: values.length - sweep.measured.length,
		damaged: sweep.damaged.length,
		files: values.length,
		loudest: Math.max(...values, 0),
		maxAttenuation,
		measured: sweep.measured.length,
		median: values[Math.floor(values.length / 2)] ?? 0
	};
}

/**
 * Missing, unreadable, or malformed cache reads as empty — never throws.
 * Entries failing the plausibility check are dropped (their files
 * re-measure on the next sweep); a wholly corrupt file reads as empty and
 * self-heals with a full sweep, in the same spirit as a missing Freshness
 * manifest.
 */
export async function readLoudnessCache(cachePath: string): Promise<LoudnessCache> {
	try {
		const raw: unknown = await fs.readJson(cachePath);
		if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return {};

		const cache: LoudnessCache = {};
		for (const [key, value] of Object.entries(raw)) {
			if (isPlausibleLoudnessCacheEntry(value)) cache[key] = value;
		}
		return cache;
	} catch {
		return {};
	}
}

const isPlausibleLoudnessCacheEntry = (value: unknown): value is LoudnessCacheEntry => {
	if (typeof value !== 'object' || value === null) return false;
	const record = value as Record<string, unknown>;
	return (
		typeof record['size'] === 'number' &&
		typeof record['mtimeMs'] === 'number' &&
		typeof record['i'] === 'number' &&
		typeof record['lra'] === 'number' &&
		(record['peak'] === null || typeof record['peak'] === 'number')
	);
};

/**
 * Persist the cache with sorted keys (code-unit comparator, the walk's
 * determinism idiom) so identical corpora produce byte-identical files.
 */
export async function writeLoudnessCache(cachePath: string, cache: LoudnessCache): Promise<void> {
	const sorted: LoudnessCache = {};
	for (const key of Object.keys(cache).sort(codeUnitCompare)) {
		const entry = cache[key];
		if (entry) sorted[key] = entry;
	}
	await fs.writeJson(cachePath, sorted);
}

const codeUnitCompare = (a: string, b: string) => {
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
};

/** Bounded stderr: the summary lands at the very end, so a rolling tail keeps
 * what parsing needs — a head-truncating cap would drop the summary. */
const STDERR_TAIL_CHARS = 16 * 1024;

const DEFAULT_CONCURRENCY = Math.min(8, Math.max(1, os.cpus().length - 1));

/** ffmpeg ebur128 decode-to-nowhere: the demuxer/level flags from the decode
 * gate's idiom (`decode.ts`); per-frame loudness lines silenced by the
 * filter's framelog=verbose so the trailing summary stays greppable. */
const EBUR128_DEMUX = '-nostdin -nostats -hide_banner -loglevel +level+info -f mp3'.split(' ');
const EBUR128_FILTER = 'ebur128=peak=true:framelog=verbose';

// One ffmpeg verdict plus the loudness read.
interface MeasureResult {
	damaged: boolean;
	measurement: LoudnessMeasurement;
}

/**
 * Full-decode loudness check for one file: ffmpeg decodes end to end
 * through ebur128, discarding output, with the data-validator's decode
 * gate idioms (`decode.ts`): `-f mp3` forces the demuxer (the default
 * format probe trips on some APEv2-tagged files) and `:framelog=verbose`
 * moves the filter's per-frame lines to verbose, so `-loglevel
 * +level+info` keeps stderr bounded: stream-header info, warning/error
 * level lines, and the trailing summary. Severity is evidence-driven:
 * a NON-zero exit is fatal (the decoder gave up); `[error]` output on a
 * zero exit means dropped damaged frames and a kept-going decode —
 * tolerated upstream, and the measurement still stands.
 */
function measureFile(absPath: string): Promise<MeasureResult> {
	return new Promise((resolve, reject) => {
		const child = spawn(
			'ffmpeg',
			[...EBUR128_DEMUX, '-i', absPath, '-filter_complex', EBUR128_FILTER, '-f', 'null', '-'],
			{ stdio: ['ignore', 'ignore', 'pipe'] }
		);

		let stderr = '';
		child.stderr.on('data', (chunk: string | Buffer) => {
			stderr = (stderr + chunk.toString()).slice(-STDERR_TAIL_CHARS);
		});

		child.on('error', (err: Error) => {
			reject(new Error(`ffmpeg ebur128 could not run for ${absPath}: ${err.message}`));
		});

		child.on('close', (exitCode) => {
			const measurement = exitCode === 0 ? parseEbur128Summary(stderr) : null;
			if (!measurement) {
				reject(
					new Error(
						`ffmpeg ebur128 ${exitCode === 0 ? 'summary did not parse' : `exited ${exitCode}`} — ${absPath}. ` +
							`stderr tail:\n${stderr.trim()}`
					)
				);
				return;
			}
			resolve({ damaged: stderr.includes('[error]'), measurement });
		});
	});
}

/** ebur128 summary parsing: integrated, LRA, and true peak. Regexes
 * anchor on the summary's stable labels — per-frame log lines are already
 * suppressed by framelog=verbose. */
const parseEbur128Summary = (stderr: string): LoudnessMeasurement | null => {
	const i = matchNumber(stderr, /\bI:\s+(-?\d+(?:\.\d+)?)\s+LUFS/);
	const lra = matchNumber(stderr, /\bLRA:\s+(-?\d+(?:\.\d+)?)\s+LU\b/);
	if (i === null || lra === null) return null;
	const peak = /Peak:\s+(-?\d+(?:\.\d+)?|-inf)\s+dBFS/.exec(stderr)?.[1];
	return {
		i,
		lra,
		// an -inf (true) peak — digital silence — has no JSON number
		peak: peak === undefined || peak === '-inf' ? null : Number(peak)
	};
};

/** First numeric capture of a regex, parsed; null on no match. */
const matchNumber = (text: string, regex: RegExp): number | null => {
	const match = regex.exec(text)?.[1];
	if (match === undefined) return null;
	const value = Number(match);
	return value === 0 ? 0 : value; // normalize parsed -0
};

/**
 * Walks the validated audio corpus and returns one EBU R128 measurement
 * per file, stat-keyed against a previous cache: unchanged files reuse
 * their cached raw measurements, added/changed files measure, removed
 * files drop out of the fresh cache by construction. Paths are the walk's
 * corpus-relative ones, the same identifier as `Track.audioUrl`.
 *
 * A missing ffmpeg binary throws as a single actionable failure instead
 * of N spawn errors (ffmpeg is already a hard generate dependency — the
 * validator's decode gate runs first). One failed measurement throws with
 * the file named; partial results are never cached, so the next run
 * re-measures what this run did not finish.
 */
export class LoudnessSweeper {
	private readonly audioPath: string;

	constructor(audioPath: string) {
		this.audioPath = audioPath;
	}

	async sweep(
		previous: LoudnessCache,
		onProgress?: (done: number, total: number) => void
	): Promise<LoudnessSweep> {
		if (!ffmpegAvailable()) {
			throw new Error(
				'ffmpeg is not available — loudness measurement needs the same binary the ' +
					"data-generator's decode gate already requires."
			);
		}

		const { files, unaccountedAudio } = await listAudioInventory(this.audioPath);
		if (unaccountedAudio.length > 0) {
			throw new Error(
				'Invariant violated: audio-shaped files the walk does not ingest are still on disk ' +
					`(the validate-or-throw prerequisite should have failed first): ${unaccountedAudio.join(', ')}`
			);
		}

		const previousMap = new Map(Object.entries(previous));
		const missing = LoudnessSweeper.staleEntries(files, previousMap);
		const pool = await LoudnessSweeper.measurePool(this.audioPath, missing, onProgress);

		// Fresh cache for the whole corpus (pruned by construction); the
		// measurements map spans the whole corpus too — gain assignment and
		// the summaries read it — so carried-over cache hits ride along.
		const cache: LoudnessCache = {};
		for (const file of files) {
			const fresh = pool.measurements.get(file.path);
			const previousEntry = previousMap.get(file.path);
			const measurement = fresh ?? previousEntry;
			if (!measurement) continue;
			cache[file.path] = { ...measurement, mtimeMs: file.mtimeMs, size: file.size };
			if (!fresh) {
				pool.measurements.set(file.path, {
					i: measurement.i,
					lra: measurement.lra,
					peak: measurement.peak
				});
			}
		}

		return {
			cache,
			damaged: pool.damaged,
			measurements: pool.measurements,
			measured: pool.measured
		};
	}

	/** Stat-keyed diff: an entry is fresh iff it matches size AND mtimeMs —
	 * the same rounded stat facts the Freshness manifest keys on. */
	private static staleEntries(
		files: AudioInventoryEntry[],
		previous: Map<string, LoudnessCacheEntry>
	): AudioInventoryEntry[] {
		return files.filter((file) => {
			const cached = previous.get(file.path);
			// second operand drops the chain: a false first operand already
			// narrows `cached` non-undefined
			return cached?.size !== file.size || cached.mtimeMs !== file.mtimeMs;
		});
	}

	/** Measure `missing` under a bounded pool (shared-iterator workers, in
	 * the decode gate's idiom — each path handled exactly once). */
	private static async measurePool(
		audioPath: string,
		missing: AudioInventoryEntry[],
		onProgress?: (done: number, total: number) => void
	): Promise<Omit<LoudnessSweep, 'cache'>> {
		const measurements = new Map<string, LoudnessMeasurement>();
		const measured: string[] = [];
		const damaged: string[] = [];
		const total = missing.length;
		const poolSize = Math.max(1, Math.min(DEFAULT_CONCURRENCY, total));
		const jobs = missing.entries();
		let done = 0;

		const workers = Array.from({ length: poolSize }, async () => {
			for (;;) {
				const step = jobs.next();
				if (step.done) return;
				const file = step.value[1];
				const result = await measureFile(path.join(audioPath, file.path));
				measurements.set(file.path, result.measurement);
				measured.push(file.path);
				if (result.damaged) damaged.push(file.path);
				done += 1;
				onProgress?.(done, total);
			}
		});

		await Promise.all(workers);
		return { damaged, measurements, measured };
	}
}
