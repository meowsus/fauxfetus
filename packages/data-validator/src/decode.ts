import { spawn, spawnSync } from 'child_process';
import os from 'os';

/**
 * Options for ffmpeg decode checks.
 *
 * `onProgress` is a CLI-concern hook: called after each file completes
 * with (done, total) so callers can render incremental progress.
 */
export interface CheckOptions {
	concurrency?: number;
	onProgress?: (done: number, total: number) => void;
}

export interface DecodeCheckResult {
	/** True iff ffmpeg decoded the file to completion (exit 0). Error-level
	 * stderr may still mark recoverable frame damage — the warning tier
	 * upstream, not a failure. */
	ok: boolean;
	/** Exit code of the ffmpeg process, or null if it never spawned. */
	exitCode: number | null;
	/** Error-level output captured from the run (capped at 16 KiB). */
	stderr: string;
}

const STDERR_CAP_CHARS = 16 * 1024;

const DEFAULT_CONCURRENCY = Math.min(8, Math.max(1, os.cpus().length - 1));

/**
 * One ffmpeg probe per call — cheap, and it lets a missing binary be
 * reported as a single actionable failure instead of N spawn failures.
 */
export function ffmpegAvailable(): boolean {
	const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
	return probe.error === undefined && probe.status === 0;
}

/**
 * Full-decode check for one file: ffmpeg demuxes and decodes it end to
 * end, discarding output. `-v error` keeps stderr limited to error-level
 * log lines, so `stderr` doubles as the frame-damage inventory.
 *
 * `-f mp3` forces the demuxer: the default format probe trips on some
 * APEv2-tagged files — it sniffs the tag bytes as a raw VVC video stream
 * and dies with exit 183 on files whose audio decodes perfectly (found on
 * `jeepers-its-a-magnet-beard.mp3`, 2026-11-28 — 45.9s of clean CBR audio
 * that the probe made look fatal). The walk only ever feeds .mp3 files,
 * so measuring the mp3 audio stream — not the probe's guess — is the
 * correct gate.
 *
 * Severity is two-tier and evidence-driven (2026-11-27 catalog sweep):
 * ~21% of the legacy catalog logs `Header missing`-class frame damage,
 * yet a plain run still exits 0 — ffmpeg recovers by dropping the bad
 * frames, and all of those files play in years of browser use. Only a
 * non-zero exit (the decoder gives up entirely on the stream) is fatal.
 * Recoverable damage is therefore a warning tier upstream, not a
 * failure.
 */
function checkDecode(absPath: string): Promise<DecodeCheckResult> {
	return new Promise((resolve) => {
		const child = spawn(
			'ffmpeg',
			['-nostdin', '-nostats', '-v', 'error', '-f', 'mp3', '-i', absPath, '-f', 'null', '-'],
			{ stdio: ['ignore', 'ignore', 'pipe'] }
		);

		let stderr = '';
		child.stderr.on('data', (chunk) => {
			if (stderr.length < STDERR_CAP_CHARS) stderr += String(chunk);
		});

		child.on('error', (err) => {
			resolve({ ok: false, exitCode: null, stderr: err.message });
		});

		child.on('close', (exitCode) => {
			resolve({ ok: exitCode === 0, exitCode, stderr });
		});
	});
}

/**
 * Check a list of absolute file paths with ffmpeg, running at most
 * `concurrency` processes at once (default: one less than the machine's
 * core count, capped at 8). Results come back in input order, one per
 * path; a result is fatal iff the exit was non-zero — error-level stderr
 * on a zero exit marks recoverable frame damage (warning tier) — see
 * `checkDecode`.
 */
export async function checkDecodes(
	paths: string[],
	{ concurrency = DEFAULT_CONCURRENCY, onProgress }: CheckOptions = {}
): Promise<DecodeCheckResult[]> {
	const total = paths.length;
	const poolSize = Math.max(1, Math.min(concurrency, total));
	const results: DecodeCheckResult[] = [];
	let done = 0;

	// Shared iterator: `next()` is synchronous, so pulling from one cursor
	// across concurrent workers hands out each index exactly once, in
	// input order — no shared mutable counter needed.
	const jobs = paths.entries();

	const workers = Array.from({ length: poolSize }, async () => {
		for (;;) {
			const step = jobs.next();
			if (step.done) return;
			const [index, absPath] = step.value;
			results[index] = await checkDecode(absPath);
			done += 1;
			onProgress?.(done, total);
		}
	});

	await Promise.all(workers);
	return results;
}
