import type { IAudioMetadata, ITag } from 'music-metadata';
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
	const tags = metadata.native['APEv2'];
	if (!Array.isArray(tags)) {
		throw new ApeTagValidationError(path, 'APEv2 tags missing or malformed', []);
	}

	assertSingleApeValue(path, tags, { plural: 'albums', tagId: 'ALBUM', valueName: 'Album name' });
	assertSingleApeValue(path, tags, {
		plural: 'artists',
		tagId: 'ARTIST',
		valueName: 'Artist name'
	});
	assertSingleApeValue(path, tags, {
		plural: 'track titles',
		tagId: 'TITLE',
		valueName: 'Track title'
	});
	assertSingleApeValue(path, tags, {
		allowEmpty: true,
		plural: 'compilation entries',
		tagId: 'COMPILATION',
		valueName: 'Compilation value'
	});
	validateComposers(path, tags);
}

/** One APE field may carry at most one entry, and (unless the field is
 * optional) that entry's value must be a string. An optional field with
 * no entry passes silently; a required field with no entry fails the
 * same string check (no match → no value → not a string). */
function assertSingleApeValue(path: string, tags: ITag[], check: SingleApeValueCheck): void {
	const { allowEmpty = false, plural, tagId, valueName } = check;
	const matches = tags.filter((item) => item.id === tagId);

	if (matches.length > 1) {
		throw new ApeTagValidationError(path, `Too many ${plural}`, tags);
	}
	if (matches.length === 0 && allowEmpty) {
		return;
	}
	if (typeof matches[0]?.value !== 'string') {
		throw new ApeTagValidationError(path, `${valueName} not a string`, tags);
	}
}

interface SingleApeValueCheck {
	/** Plural noun for the "too many" error, e.g. 'albums'. */
	plural: string;
	/** APE field id, e.g. 'ALBUM'. */
	tagId: string;
	/** A field name for the "not a string" error, e.g. 'Album name'. */
	valueName: string;
	/** An absent field is acceptable (the COMPILATION flag). */
	allowEmpty?: boolean;
}

/** COMPOSER must exist at all, and every entry must carry a string value. */
function validateComposers(path: string, tags: ITag[]): void {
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
