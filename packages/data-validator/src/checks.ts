import type { IAudioMetadata } from 'music-metadata';
import { z } from 'zod';
import { ApeTagValidationError, FormatValidationError, SchemaValidationError } from './errors';

export const ValidMetadataSchema = z.object({
	format: z.object({
		tagTypes: z.array(z.string()).length(1)
	}),
	quality: z.object({
		warnings: z.array(z.any()).length(0)
	}),
	native: z.object({
		APEv2: z.array(
			z.object({
				id: z.string(),
				value: z.union([
					z.string(),
					// Embedded cover art
					z.object({
						description: z.string(),
						data: z.instanceof(Uint8Array)
					})
				])
			})
		)
	})
});

export function validateSchema(path: string, metadata: IAudioMetadata): void {
	const result = ValidMetadataSchema.safeParse(metadata);

	if (!result.success) {
		throw new SchemaValidationError(path, result.error, metadata);
	}
}

export function validateFormat(path: string, metadata: IAudioMetadata): void {
	const { tagTypes } = metadata.format;

	if (tagTypes[0] !== 'APEv2') {
		throw new FormatValidationError(path, `Wrong tagType (found ${tagTypes[0]})`, tagTypes);
	}
}

export function validateApeTags(path: string, metadata: IAudioMetadata): void {
	// The Zod schema in `validateSchema` declares `APEv2` as a required
	// array, so this branch is structurally unreachable when both
	// checks run in order. Guard anyway: a malformed file may slip
	// through if the schema ever loosens, and a clear validation error
	// is better than a `Cannot read properties of undefined` crash.
	const tags = metadata.native.APEv2;
	if (!Array.isArray(tags)) {
		throw new ApeTagValidationError(path, 'APEv2 tags missing or malformed', []);
	}

	const album = tags.filter((item) => item.id === 'ALBUM');

	if (!album) {
		throw new ApeTagValidationError(path, 'No album name', tags);
	}

	if (album.length > 1) {
		throw new ApeTagValidationError(path, 'Too many albums', tags);
	}

	if (typeof album[0].value !== 'string') {
		throw new ApeTagValidationError(path, 'Album name not a string', tags);
	}

	const artist = tags.filter((item) => item.id === 'ARTIST');

	if (!artist) {
		throw new ApeTagValidationError(path, 'No artist name', tags);
	}

	if (artist.length > 1) {
		throw new ApeTagValidationError(path, 'Too many artists', tags);
	}

	if (typeof artist[0].value !== 'string') {
		throw new ApeTagValidationError(path, 'Artist name not a string', tags);
	}

	const title = tags.filter((item) => item.id === 'TITLE');

	if (!title) {
		throw new ApeTagValidationError(path, 'Not track title', tags);
	}

	if (title.length > 1) {
		throw new ApeTagValidationError(path, 'Too many track titles', tags);
	}

	if (typeof title[0].value !== 'string') {
		throw new ApeTagValidationError(path, 'Track title not a string', tags);
	}

	const compilation = tags.filter((item) => item.id === 'COMPILATION');

	if (compilation.length > 1) {
		throw new ApeTagValidationError(path, 'Too many compilation entries', tags);
	} else if (compilation.length === 1 && typeof compilation[0].value !== 'string') {
		throw new ApeTagValidationError(path, 'Compilation value not a string', tags);
	}

	const composer = tags.filter((item) => item.id === 'COMPOSER');

	if (composer.length === 0) {
		throw new ApeTagValidationError(path, 'No composer', tags);
	}

	for (const item of composer) {
		if (typeof item.value !== 'string') {
			throw new ApeTagValidationError(path, 'Composer not a string', tags);
		}
	}
}
