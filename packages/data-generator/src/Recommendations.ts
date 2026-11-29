import type { Album, Artist, Recommendations } from './Types';

/**
 * Collect the COMPOSER tag values of one album's tracks into `composers`.
 * Comp/split releases are excluded structurally: they are first-class
 * Compilation records outside the artist→album graph, so their one-off
 * cross-artist COMPOSER credits can't leak into anyone's composer set.
 * The literal 'Unknown' (case-insensitive) is filtered out as a placeholder
 * for members whose name wasn't recorded.
 */
function collectAlbumComposers(album: Album, composers: Set<string>): void {
	for (const track of album.tracks) {
		const apeTags = track.metadata?.native['APEv2'] ?? [];
		for (const tag of apeTags) {
			if (tag.id !== 'COMPOSER') continue;
			if (typeof tag.value !== 'string') continue;
			if (tag.value.trim().toLowerCase() === 'unknown') continue;
			composers.add(tag.value);
		}
	}
}

/**
 * Build the per-artist composer set from the catalog. The set is normalized
 * to a sorted array for stable, deterministic output.
 */
export function buildComposerSets(catalog: Artist[]): Map<string, string[]> {
	const sets = new Map<string, string[]>();

	for (const artist of catalog) {
		const composers = new Set<string>();

		for (const album of artist.albums) {
			collectAlbumComposers(album, composers);
		}

		sets.set(artist.slug, [...composers].sort());
	}

	return sets;
}

/**
 * Score the recommendation candidates for one source artist: every other
 * artist with at least one composer in common, ordered by
 *   1. sharedCount desc — size of the COMPOSER intersection
 *   2. extrasCount asc — how many extra composers the candidate has
 *      (so an exact-member match outranks a superset)
 *   3. artistSlug asc — deterministic tiebreaker
 */
function collectCandidates(
	composerSets: Map<string, string[]>,
	sourceSlug: string,
	sourceSet: Set<string>
): { artistSlug: string; sharedCount: number; extrasCount: number }[] {
	const candidates: {
		artistSlug: string;
		sharedCount: number;
		extrasCount: number;
	}[] = [];

	for (const [candidateSlug, candidateComposers] of composerSets) {
		if (candidateSlug === sourceSlug) continue;
		if (candidateComposers.length === 0) continue;

		const shared = candidateComposers.filter((name) => sourceSet.has(name));
		if (shared.length === 0) continue;

		candidates.push({
			artistSlug: candidateSlug,
			sharedCount: shared.length,
			extrasCount: candidateComposers.length - shared.length
		});
	}

	candidates.sort((a, b) => {
		if (b.sharedCount !== a.sharedCount) return b.sharedCount - a.sharedCount;
		if (a.extrasCount !== b.extrasCount) return a.extrasCount - b.extrasCount;
		return a.artistSlug.localeCompare(b.artistSlug);
	});

	return candidates;
}

/**
 * Build the recommendations graph. For each artist, recommend other
 * artists by shared composers (ordering as scored in collectCandidates).
 * Self-recommendations and zero-overlap candidates are omitted.
 */
export function buildRecommendations(composerSets: Map<string, string[]>): Recommendations {
	const graph: Recommendations = {};

	for (const [sourceSlug, sourceComposers] of composerSets) {
		const sourceSet = new Set(sourceComposers);

		if (sourceSet.size === 0) {
			graph[sourceSlug] = [];
			continue;
		}

		graph[sourceSlug] = collectCandidates(composerSets, sourceSlug, sourceSet).map(
			(candidate) => candidate.artistSlug
		);
	}

	return graph;
}
