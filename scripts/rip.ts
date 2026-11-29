import { Ripper } from '@fauxfetus/ripper';
import path from 'path';

const CWD = process.cwd();

const config = {
	audioDir: path.resolve(CWD, process.env['FF_AUDIO_DIR'] ?? 'static/audio'),
	cdDevice: process.env['FF_CD_DEVICE'] ?? '/dev/sr0'
};

const ripper = new Ripper(config);
const exitCode = await ripper.run();
process.exit(exitCode);
