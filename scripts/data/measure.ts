import {
	LOUDNESS_CACHE_FILENAME,
	LOUDNESS_CEILING_LUFS,
	LoudnessSweeper,
	ceilingImpactAt,
	readLoudnessCache,
	summarizeLoudness,
	writeLoudnessCache
} from '@fauxfetus/data-generator';
import path from 'path';

const CWD = process.cwd();

const READ_PATH = path.resolve(CWD, 'static/audio');
const WRITE_PATH = path.resolve(CWD, 'static/data');

// The loudness sweep spawns one ffmpeg ebur128 decode per file under a
// bounded pool — show incremental progress on a single reused line, then
// break to a fresh line so the report below stays greppable.
const progress = { shown: false };

// Read-only diagnostic against the corpus: sweeps every mp3, stat-keyed
// against the loudness cache. The fresh cache is persisted back (same
// stat-keyed sidecar generate uses), so a cold-cache measure pays the
// decode once and a following generate runs warm.
const previous = await readLoudnessCache(path.join(WRITE_PATH, LOUDNESS_CACHE_FILENAME));
const sweep = await new LoudnessSweeper(READ_PATH).sweep(previous, (done, total) => {
	if (done === total || done % 500 === 0) {
		progress.shown = true;
		process.stdout.write(`\r measuring ${done}/${total} files…`);
	}
});

if (progress.shown) process.stdout.write('\r' + ' '.repeat(50) + '\r\n');
await writeLoudnessCache(path.join(WRITE_PATH, LOUDNESS_CACHE_FILENAME), sweep.cache);

const summary = summarizeLoudness(sweep);
console.log(
	`Corpus: ${summary.files} files — ${summary.measured} measured this run, ` +
		`${summary.cached} cached, ${summary.damaged} damaged-but-recoverable.`
);
console.log(`Integrated loudness (LUFS): median ${summary.median}, loudest ${summary.loudest}.`);

// Ceiling decision checkpoint: the report compares candidate ceilings
// against the real distribution; -1 dB pulls around the median are
// audible but mild, so the useful range brackets the median.
const values = [...sweep.measurements.values()].map((measurement) => measurement.i);
console.log('\nCeiling candidates (integrated LUFS → attenuated share / max pull):');
for (const candidate of [-9, -10, -11, -12, -13, LOUDNESS_CEILING_LUFS, -15, -16]) {
	const impact = ceilingImpactAt(values, candidate);
	const share = summary.files === 0 ? 0 : Math.round((impact.attenuated / summary.files) * 100);
	const marker = candidate === LOUDNESS_CEILING_LUFS ? '  ← current' : '';
	console.log(
		`  ${String(candidate).padStart(3)} LUFS: ${impact.attenuated}/${summary.files} (${share}%) ` +
			`atten., max pull ${impact.maxAttenuation} dB${marker}`
	);
}

process.exit(0);
