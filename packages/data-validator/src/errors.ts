import type { IAudioMetadata } from 'music-metadata';
import { inspect } from 'util';
import { z } from 'zod';
import type { DecodeCheckResult } from './decode';

export const stringify = (value: unknown) =>
	inspect(value, { depth: 3, colors: false, maxArrayLength: 50, maxStringLength: 500 });

export class ValidationError extends Error {
	constructor(path: string, message: string, context?: unknown) {
		const suffix = context !== undefined ? `\n\nRelevant data:\n${stringify(context)}` : '';
		super(`${path}\n${message}${suffix}`);
	}
}

export class SchemaValidationError extends ValidationError {
	constructor(path: string, error: z.ZodError, metadata: IAudioMetadata) {
		super(path, `Schema validation failed:\n${z.prettifyError(error)}`, {
			format: metadata.format,
			quality: metadata.quality,
			native: metadata.native
		});
	}
}

export class FormatValidationError extends ValidationError {
	constructor(path: string, message: string, tagTypes: string[]) {
		super(path, `Format validation failed: ${message}`, tagTypes);
	}
}

export class DecodeValidationError extends ValidationError {
	/**
	 * `kind` picks the bullet wording: the fatal tier is reported as a
	 * validation failure, the recoverable-damage tier as a warning.
	 */
	constructor(path: string, kind: 'failed' | 'warned', detail: string) {
		super(path, `Decode ${kind === 'failed' ? 'validation failed' : 'warning'}: ${detail}`);
	}
}

export class ApeTagValidationError extends ValidationError {
	constructor(path: string, message: string, apeTags: unknown[]) {
		super(path, `Tag validation failed: ${message}`, apeTags);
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
export function describeDecodeFailure({ exitCode, stderr }: DecodeCheckResult): string {
	if (exitCode === null) {
		return `ffmpeg could not be run (${stderr.trim() || 'unknown error'})`;
	}

	const excerpt = excerptFfmpeg(stderr);

	return `ffmpeg exited ${exitCode}${excerpt ? `: ${excerpt}` : ''}`;
}

/** Warning tier: ffmpeg decoded the file by dropping the damaged frames. */
export function describeDecodeNoise({ stderr }: DecodeCheckResult): string {
	return `recoverable frame damage — ffmpeg dropped frames while decoding: ${
		excerptFfmpeg(stderr, 1) || 'none recorded'
	}`;
}
