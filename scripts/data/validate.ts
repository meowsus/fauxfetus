import { Validator } from '@fauxfetus/data-validator';
import path from 'path';

const CWD = process.cwd();

const READ_PATH = path.resolve(CWD, 'static/audio');

const validator = new Validator(READ_PATH);

// The ffmpeg decode pass spawns one process per file under a bounded
// pool — show incremental progress on a single reused line, then break
// to a fresh line so the report below stays greppable.
const progress = { shown: false };
const summary = await validator.run({
	onProgress: (done, total) => {
		if (done === total || done % 500 === 0) {
			progress.shown = true;
			process.stdout.write(`\r decoding ${done}/${total} files…`);
		}
	}
});

if (progress.shown) process.stdout.write('\r' + ' '.repeat(50) + '\r\n');

validator.printReport(summary);
process.exit(summary.failures.length > 0 ? 1 : 0);
