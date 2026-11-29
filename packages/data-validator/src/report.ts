import type { ValidationSummary } from './types';

/**
 * Pretty-print a `ValidationSummary` to the console. Use `console.log`
 * for the success path and `console.error` for the failure path so the
 * latter is easy to redirect to logs.
 *
 * `readPath` is only used to format the "no files found" message; pass
 * it when `summary.checked === 0` and you want a helpful context line,
 * otherwise it can be omitted.
 */
export function printValidationReport(
	summary: ValidationSummary,
	readPath?: string,
	out: Console = console
): void {
	const { checked, failures, decodeWarnings } = summary;

	if (checked === 0 && failures.length === 0) {
		out.log(`No .mp3 files found in ${readPath ?? '(unknown path)'} — nothing to validate.`);
		return;
	}

	if (failures.length === 0) {
		printSuccessLine(summary, out);
	} else {
		printFailureGroups(failures, out);
	}

	printDecodeWarnings(decodeWarnings, out);
}

const printSuccessLine = (summary: ValidationSummary, out: Console): void => {
	const clean =
		typeof summary.decoded === 'number' && (summary.decodeWarnings?.length ?? 0) === 0
			? ' — all decoded cleanly by ffmpeg'
			: '';
	out.log(`✓ Validated ${summary.checked} track${summary.checked === 1 ? '' : 's'}${clean}.`);
};

const printFailureGroups = (failures: { path: string; error: Error }[], out: Console): void => {
	const grouped = groupByPath(failures);

	out.error(
		`✗ Found ${failures.length} error${failures.length === 1 ? '' : 's'} across ${grouped.size} file${grouped.size === 1 ? '' : 's'}:`
	);
	for (const [filePath, fileErrors] of grouped) {
		out.error(`\n  ${filePath}`);
		for (const error of fileErrors) {
			out.error(`    - ${stripPathPrefix(error.message, filePath)}`);
		}
	}
};

const printDecodeWarnings = (
	decodeWarnings: { path: string; error: Error }[] | undefined,
	out: Console
): void => {
	if (!decodeWarnings || decodeWarnings.length === 0) return;

	const n = decodeWarnings.length;
	out.warn(
		`⚠ ${n} track${n === 1 ? '' : 's'} decode with recoverable frame errors — ffmpeg dropped the damaged frames, so the audio plays, but the damage is real (re-rip candidates):`
	);
	for (const { path: filePath, error } of decodeWarnings) {
		out.warn(`\n  ${filePath}\n    - ${stripPathPrefix(error.message, filePath)}`);
	}
};

const groupByPath = (failures: { path: string; error: Error }[]): Map<string, Error[]> => {
	const grouped = new Map<string, Error[]>();
	for (const { path: filePath, error } of failures) {
		const list = grouped.get(filePath) ?? [];
		list.push(error);
		grouped.set(filePath, list);
	}
	return grouped;
};

/**
 * `ValidationError` prepends the file path as the first line of
 * `error.message`, but callers print the path as their group header —
 * drop the duplicate so it doesn't eat the line budget. Without this,
 * `Schema validation failed:` would be the only line shown and the
 * actual Zod error (which lives on the *next* line) would be cut off,
 * producing a blank-looking report.
 */
const stripPathPrefix = (message: string, path: string): string => {
	const lines = message.split('\n');
	if (lines[0] === path) lines.shift();
	return lines.join('\n    ');
};
