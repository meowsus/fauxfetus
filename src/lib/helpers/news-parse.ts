/**
 * SERVER-ONLY (loaded via news.ts): frontmatter + raw-file reading for
 * the news pipeline. Consumers are prerender-time load functions and
 * the sitemap +server.ts.
 */
import fs from 'fs-extra';
import matter from 'gray-matter';
import { join } from 'path';
import type { NewsArtistEntry, NewsMusicEntry } from './news-types.js';

const NEWS_DIR = 'content/news';
const FILENAME_RE = /^(\d{4}-\d{2}-\d{2})-(.+)\.md$/;
const EXCERPT_LENGTH = 240;

export interface RawNewsFile {
	file: string;
	date: string;
	slug: string;
	title: string;
	music: NewsMusicEntry[];
	raw: string;
}

const malformed = (file: string, detail: string): Error => Error(`${file}: ${detail}`);
/** Descending comparator for lexically-comparable keys (ISO date filenames). */
function descending(one: string, other: string): number {
	if (one === other) return 0;
	return one < other ? 1 : -1;
}

function requireString(value: unknown, detail: string, file: string): string {
	if (typeof value !== 'string' || value.trim() === '') {
		throw malformed(file, detail);
	}
	return value.trim();
}

/** Unknown-key rejection with the file named, so the offending post is
 *  findable without bisecting content/news. Callers pre-guard that at least
 *  one unknown key exists (an empty `unknown` list reads as a typo'd call). */
function unknownKeysError(
	file: string,
	what: string,
	record: Record<string, unknown>,
	allowed: string[]
): Error {
	const unknown = Object.keys(record).filter((key) => !allowed.includes(key));
	return malformed(
		file,
		`${what}: unknown key(s) "${unknown.join('", "')}" (expected only: ${allowed.join(', ')})`
	);
}

/** One slug list from frontmatter (`albums` or `releases`). */
function parseSlugList(value: unknown, field: string, entryIndex: number, file: string): string[] {
	if (!Array.isArray(value)) {
		throw malformed(file, `music[${entryIndex}].${field} must be a list of slugs`);
	}
	return value.map((slug, slugIndex) => {
		if (typeof slug !== 'string' || slug.trim() === '') {
			throw malformed(
				file,
				`music[${entryIndex}].${field}[${slugIndex}] must be a non-empty slug string; quote slugs that look like numbers (e.g. '060503')`
			);
		}
		return slug.trim();
	});
}

function parseMusicEntry(item: unknown, entryIndex: number, file: string): NewsMusicEntry {
	if (typeof item !== 'object' || item === null) {
		throw malformed(
			file,
			`music[${entryIndex}] must be an object with "artist" (or "releases" for first-class splits/comps)`
		);
	}
	const entry = item as Record<string, unknown>;
	const hasArtist = entry['artist'] !== undefined;
	const hasReleases = entry['releases'] !== undefined;
	if (hasArtist === hasReleases) {
		throw malformed(
			file,
			`music[${entryIndex}] must set exactly one of "artist" or "releases" — artist entries announce artists and their own albums; releases entries announce first-class splits/comps`
		);
	}

	if (hasReleases) {
		const allowedReleases = ['releases'];
		if (Object.keys(entry).some((key) => !allowedReleases.includes(key))) {
			throw unknownKeysError(file, `music[${entryIndex}]`, entry, allowedReleases);
		}
		return { releases: parseSlugList(entry['releases'], 'releases', entryIndex, file) };
	}

	const allowedArtist = ['artist', 'albums'];
	if (Object.keys(entry).some((key) => !allowedArtist.includes(key))) {
		throw unknownKeysError(file, `music[${entryIndex}]`, entry, allowedArtist);
	}
	const parsed: NewsArtistEntry = {
		artist: requireString(entry['artist'], `music[${entryIndex}] requires an "artist" slug`, file)
	};
	if (entry['albums'] !== undefined) {
		parsed.albums = parseSlugList(entry['albums'], 'albums', entryIndex, file);
	}
	return parsed;
}

function parseMusicEntries(value: unknown, file: string): NewsMusicEntry[] {
	if (!Array.isArray(value)) {
		throw malformed(file, '"music" must be a list of { artist, albums? } or { releases } entries');
	}
	return value.map((item, index) => parseMusicEntry(item, index, file));
}

function parseFrontmatter(data: unknown, file: string): { title: string; music: NewsMusicEntry[] } {
	if (typeof data !== 'object' || data === null) {
		throw malformed(file, 'missing frontmatter "title"');
	}
	const record = data as Record<string, unknown>;
	if (Object.keys(record).some((key) => key !== 'title' && key !== 'music')) {
		throw unknownKeysError(file, 'frontmatter', record, ['title', 'music']);
	}

	const title = requireString(record['title'], 'frontmatter requires a non-empty "title"', file);
	const music = record['music'] === undefined ? [] : parseMusicEntries(record['music'], file);

	return { music, title };
}

/** Plain-text teaser: first paragraph of the raw markdown, markup stripped. */
export function excerptFromRaw(raw: string): string {
	const paragraphs = raw.split(/\n{2,}/).map((paragraph) => paragraph.trim());
	const firstPara =
		paragraphs.find((paragraph) => paragraph.length > 0 && !paragraph.startsWith('```')) ?? '';
	const text = firstPara
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*_`]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	if (text.length <= EXCERPT_LENGTH) return text;
	return `${text.slice(0, EXCERPT_LENGTH).replace(/\s+\S*$/, '')}…`;
}

export async function loadRawNewsFiles(): Promise<RawNewsFile[]> {
	const dir = join(process.cwd(), NEWS_DIR);
	const names = (await fs.readdir(dir)).filter((name) => name.endsWith('.md'));

	// YYYY-MM-DD prefixes: descending sort = newest first.
	names.sort(descending);

	return Promise.all(
		names.map(async (name) => {
			const file = `${NEWS_DIR}/${name}`;
			const match = FILENAME_RE.exec(name);
			if (!match) {
				throw new Error(`${file}: filename must be YYYY-MM-DD-<slug>.md`);
			}
			const date = match[1] ?? '';
			// Full stem (date included): the permalink slug, per approved design.
			const slug = name.replace(/\.md$/, '');
			if (Number.isNaN(Date.parse(date))) {
				throw new Error(`${file}: "${date}" is not a valid date`);
			}

			const contents = await fs.readFile(join(dir, name), 'utf-8');
			const { content, data } = matter(contents);
			const frontmatter = parseFrontmatter(data, file);

			return { date, file, music: frontmatter.music, raw: content, slug, title: frontmatter.title };
		})
	);
}
