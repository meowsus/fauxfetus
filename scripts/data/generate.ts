import {
	DataGenerator,
	Freshness,
	LOUDNESS_CEILING_LUFS,
	type FreshnessReport
} from '@fauxfetus/data-generator';
import path from 'path';

const CWD = process.cwd();

const READ_PATH = path.resolve(CWD, 'static/audio');
const WRITE_PATH = path.resolve(CWD, 'static/data');

/**
 * `--if-stale`: regenerate only when the audio corpus drifted from the
 * last successful generate (Freshness manifest compare — one stat-only
 * walk, no metadata parsing, no ffmpeg decode). Pipeline stages
 * (scripts/lib/preflight.sh) pass this so deploy/release never re-run
 * the expensive validation sweep on unchanged audio; a bare
 * `pnpm data:generate` always runs the full pass.
 */
const ifStale = process.argv.includes('--if-stale');

/** CLI-facing drift report; the full paths are shown to be greppable. */
function printDrift(report: FreshnessReport): void {
	const corpus = path.relative(CWD, READ_PATH);

	if (report.manifestMissing) {
		console.log(
			`⬇ No freshness manifest for ${corpus} (fresh checkout, or pre-manifest generate):`
		);
	} else {
		console.log(`⬇ Audio changed since the last generate of ${corpus}:`);
	}

	const groups: [label: string, files: string[]][] = [
		['added', report.added],
		['changed', report.changed],
		['removed', report.removed],
		['unaccounted audio', report.unaccountedAudio]
	];

	for (const [label, files] of groups) {
		if (files.length === 0) continue;

		console.log(`\t${label} (${files.length}):`);
		for (const file of files) {
			console.log(`\t\t${path.join(corpus, file)}`);
		}
	}
}

let exitCode = 0;
try {
	if (ifStale) {
		const report = await new Freshness(READ_PATH, WRITE_PATH).scan();

		if (report.fresh) {
			console.log(
				`✓ ${report.audioFiles} audio files unchanged since the last generate — ${path.relative(CWD, WRITE_PATH)} is up to date. Skipping validation and generation.`
			);
			process.exit(0);
		}

		printDrift(report);
		console.log('→ Running full validation and generation.');
	}

	const generator = await DataGenerator.create(READ_PATH, WRITE_PATH);

	// The loudness sweep measures one ffmpeg ebur128 decode per not-yet-
	// cached file under a bounded pool — incremental progress on a single
	// reused line, then a fresh line so the summary stays greppable.
	const progress = { shown: false };
	const loudness = await generator.run({
		onProgress: (done, total) => {
			if (done === total || done % 500 === 0) {
				progress.shown = true;
				process.stdout.write(`\r measuring ${done}/${total} files…`);
			}
		}
	});
	if (progress.shown) process.stdout.write('\r' + ' '.repeat(50) + '\r\n');

	console.log(
		`Loudness @ ${LOUDNESS_CEILING_LUFS} LUFS ceiling: ${loudness.attenuated}/${loudness.files} tracks ` +
			`attenuated (max pull ${loudness.maxAttenuation} dB; median ${loudness.median} LUFS, loudest ` +
			`${loudness.loudest} LUFS; ${loudness.measured} measured, ${loudness.cached} cached, ` +
			`${loudness.damaged} damaged-but-recoverable)`
	);
} catch (error) {
	// Validation errors are pre-formatted with their own report; this
	// prevents Node from dumping a stack trace on top of the report.
	console.error(error instanceof Error ? error.message : String(error));
	exitCode = 1;
}

process.exit(exitCode);
