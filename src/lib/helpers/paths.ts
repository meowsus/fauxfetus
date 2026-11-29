/**
 * Placement-aware path builders for catalog pages. Client-safe (no Node
 * imports): call these and wrap the raw href in `resolve()` from
 * `$app/paths` at the page/component boundary.
 *
 * Two placement worlds exist in the catalog URLs:
 *
 * - own releases: `/artists/<artistSlug>/<albumSlug>/…`
 * - comp/split releases: `/compilations/<compSlug>/…` — one first-class
 *   release page shared by every performer, so the URL never encodes the
 *   announcing or performing artist ( performers link back to their own
 *   artist pages from the release page).
 *
 * Every href is a raw site-absolute pathname (no leading slash, matching
 * SvelteKit 3's resolve() pathname form) and never carries a trailing
 * slash; the trailing-slash canon lives at canonicalUrl()/the server:
 */
import type { CompilationKind } from '@fauxfetus/data-generator';

/** Union of every catalog-internal raw path a builder can produce. Use it
 * as a prop type where a component accepts "an href into the catalog" and
 * let the page wrap it in resolve(). */
export type CatalogHref = `artists/${string}` | `compilations/${string}`;

/** Artist index page for one artist. */
export const artistPath = (artistSlug: string): CatalogHref => `artists/${artistSlug}`;

/** Own-album release page. */
export const albumPath = (artistSlug: string, albumSlug: string): CatalogHref =>
	`artists/${artistSlug}/${albumSlug}`;

/** Comp/split release page (shared by all performers). */
export const compilationPath = (compSlug: string): CatalogHref => `compilations/${compSlug}`;

/** Structural placement marker shared by Track and catalog view-models. */
export interface TrackPlacement {
	/** Track slug (canonical — the track's own slug, never re-slugged). */
	slug: string;
	/** Own-album placement: the performer's artist page. Comp placement:
	 * unused (comp URLs are artist-anonymous). */
	artistSlug: string;
	/** Own album: the parent album's slug. Comp: the compilation's slug. */
	albumSlug: string;
	/** Whether this placement lives under /compilations/. */
	isCompilation: boolean;
}

/** Release page a track lives on: comp track → the comp release page;
 * own-album track → the artist's album page. */
export function trackReleasePath(track: TrackPlacement): CatalogHref {
	return track.isCompilation
		? compilationPath(track.albumSlug)
		: albumPath(track.artistSlug, track.albumSlug);
}

/** Track page, placement-aware: comp tracks at
 * `/compilations/<comp>/<track>`, own-album tracks inside the artist tree. */
export function trackPath(track: TrackPlacement): CatalogHref {
	return track.isCompilation
		? `compilations/${track.albumSlug}/${track.slug}`
		: `artists/${track.artistSlug}/${track.albumSlug}/${track.slug}`;
}

/** Release row for catalog/news view-models: an own album (kind absent) or
 * a first-class comp/split (kind set). */
export interface ReleaseRow {
	/** Announcing/own artist — used by album placement only. */
	artistSlug: string;
	releaseSlug: string;
	kind?: CompilationKind;
}

/** Release page for a row, branched on kind: comps route to
 * /compilations/<slug>, own albums to /artists/<artist>/<slug>. */
export function releasePath(release: ReleaseRow): CatalogHref {
	return release.kind
		? compilationPath(release.releaseSlug)
		: albumPath(release.artistSlug, release.releaseSlug);
}
