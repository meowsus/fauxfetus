import { SvelteMap } from 'svelte/reactivity';

/** Letter bin = first character of the name, with "The" prefixes ignored —
 *  'The Barco Project' files under B. Catalog arrays ship pre-sorted on this
 *  same stripped key, so insertion order keeps every bin alphabetical with
 *  'The …' names in their stripped position. Non A–Z (digits, symbols)
 *  bucket under '#'. */
export const letterFor = (name: string): string => {
	const first = name
		.replace(/^the\s+/i, '')
		.charAt(0)
		.toUpperCase();
	return /[A-Z]/.test(first) ? first : '#';
};

/** Heading anchor for a letter bin under the given archive: 'artists' →
 *  'artists-other' / 'artists-b'; 'compilations' → 'compilations-c'. */
export const letterAnchor = (prefix: string, letter: string): string =>
	letter === '#' ? `${prefix}-other` : `${prefix}-${letter.toLowerCase()}`;

/** Bin [item] keyed by the stripped first letter, preserving the archive's
 *  pre-sorted insertion order within each bin. Returns entries in the shape
 *  the A–Z archive markup iterates. */
export const groupByLetter = <T>(
	items: readonly T[],
	nameOf: (item: T) => string
): [string, T[]][] => {
	const map = new SvelteMap<string, T[]>();
	for (const item of items) {
		const letter = letterFor(nameOf(item));
		const bucket = map.get(letter) ?? [];
		bucket.push(item);
		map.set(letter, bucket);
	}
	return [...map.entries()];
};
