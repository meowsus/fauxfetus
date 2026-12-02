// Resolved href helpers stay in this app-side module so that packages/ui
// components receive base-bridged, resolved download links verbatim.
import { asset } from '$app/paths';

/**
 * Raw server path for the album-zip sidecar (deployed at fauxfetus.net/dl/,
 * outside the SvelteKit route tree). Prefer the ...Href helpers below —
 * the sidecar only exists on the server, so download buttons 404 in local
 * dev/preview by design.
 *
 * Keep this module free of Node-only imports (fs/path): it is shared with
 * the browser bundle. For the same reason, don't import readCatalog from
 * `#lib/helpers/catalog.ts` here — that module is server-only.
 */
export const albumZipPath = (artistSlug: string, albumSlug: string): string =>
	`dl/${artistSlug}/${albumSlug}/`;

/** Same sidecar, comp/split form: one zip per first-class release
 * (/dl/{compSlug}/, artist-anonymous), performer-independent like the
 * release page. */
export const compilationZipPath = (compSlug: string): string => `dl/${compSlug}/`;

/** The generated Asset param union can't see runtime-built paths (the
 * sidecar route, catalog mp3s), so the one base-bridging cast per href
 * lives here — inline in the app-side helper — instead of at every call
 * site; components receive resolved hrefs verbatim. */
const toAssetHref = (path: string): string => asset(path as Parameters<typeof asset>[0]);

/** Resolved href for the album release's zip download. */
export const albumZipHref = (artistSlug: string, albumSlug: string): string =>
	toAssetHref(albumZipPath(artistSlug, albumSlug));

/** Resolved href for a comp/split release's zip download. */
export const compilationZipHref = (compSlug: string): string =>
	toAssetHref(compilationZipPath(compSlug));

/** Resolved href for a track's direct mp3 artifact. */
export const trackAudioHref = (audioUrl: string): string => toAssetHref(`audio/${audioUrl}`);
