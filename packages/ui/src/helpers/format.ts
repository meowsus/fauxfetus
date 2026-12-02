// Shared display voices: dates, track numbers. Pure Intl + string shaping
// only — safe for prerender and the storybook workbench alike. The routes
// used to hand-roll each of these; the ledger grammar lives in one place now.

const LONG_FORMATTER = new Intl.DateTimeFormat('en-US', {
	day: 'numeric',
	month: 'long',
	timeZone: 'UTC',
	year: 'numeric'
});

const SHORT_FORMATTER = new Intl.DateTimeFormat('en-US', {
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC',
	year: 'numeric'
});

const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC'
});

/**
 * '2026-11-14' -> 'November 14, 2026'.
 * Fixed locale + UTC so prerendered output is identical on every machine.
 */
export const formatDateLong = (iso: string): string => LONG_FORMATTER.format(new Date(iso));

/**
 * '2026-11-14' -> 'Nov 14, 2026' — the ledger/newslist date voice (the
 * caps styling uppercases it further in presentation).
 */
export const formatDateShort = (iso: string): string => SHORT_FORMATTER.format(new Date(iso));

/**
 * '2026-11-14' -> 'Nov 14' — the news archive entry date: the owning year
 * heads the group, so entries carry month + day only (caps voice uppercases).
 */
export const formatDateMonthDay = (iso: string): string =>
	MONTH_DAY_FORMATTER.format(new Date(iso));

/** '3' -> '03' — the padded track-number voice, so row gutters read level. */
export const formatTrackNumber = (number: number | null, index: number): string => {
	const value = number ?? index + 1;
	return value < 10 ? `0${value}` : String(value);
};
