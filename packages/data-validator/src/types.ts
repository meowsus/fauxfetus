import type { IAudioMetadata } from 'music-metadata';

export type PathMetadataTuple = [audioUrl: string, metadata: IAudioMetadata];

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
