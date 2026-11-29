/** Canonical site origin: no trailing slash. File artifacts (feeds) use this
 * directly; HTML routes go through canonicalUrl(). */
export const BASE_URL = 'https://fauxfetus.net';
const SITE_NAME = 'Faux Fetus';
const DEFAULT_OG_IMAGE = `${BASE_URL}/og-image.png`;

/**
 * Wraps a JSON-LD object in a <script type="application/ld+json"> HTML string.
 */
export function jsonLdScript(data: Record<string, unknown>): string {
	return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

/**
 * Returns the full canonical URL for a given path.
 * Paths should start with / and end with / (trailing slash convention).
 */
export function canonicalUrl(path: string): string {
	if (!path.startsWith('/')) path = '/' + path;
	if (!path.endsWith('/')) path = path + '/';
	return `${BASE_URL}${path}`;
}

/**
 * Returns an object of Open Graph + Twitter Card meta tag key-value pairs.
 * Use in <svelte:head> with meta tags.
 */
export function ogMeta({
	description,
	image,
	title,
	type = 'website',
	url
}: {
	title: string;
	description: string;
	url: string;
	type?: string;
	image?: string;
}): Record<string, string> {
	const ogImage = image ?? DEFAULT_OG_IMAGE;
	return {
		'og:description': description,
		'og:image': ogImage,
		'og:site_name': SITE_NAME,
		'og:title': title,
		'og:type': type,
		'og:url': url,
		'twitter:card': 'summary_large_image',
		'twitter:description': description,
		'twitter:image': ogImage,
		'twitter:title': title
	};
}

/**
 * JSON-LD structured data constructors.
 */

/** WebSite schema for the homepage. */
export function jsonLdWebsite() {
	return {
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		name: SITE_NAME,
		url: BASE_URL
	};
}

/** CollectionPage schema for the artists listing. */
export function jsonLdCollectionPage(url: string, name: string) {
	return {
		'@context': 'https://schema.org',
		'@type': 'CollectionPage',
		name,
		url
	};
}

/** MusicGroup schema for an artist page. */
export function jsonLdMusicGroup(artist: {
	name: string;
	slug: string;
	albums?: { name: string; slug: string }[];
	appearsOn?: { name: string; slug: string; kind?: string }[];
}) {
	const ld: Record<string, unknown> = {
		'@context': 'https://schema.org',
		'@type': 'MusicGroup',
		name: artist.name,
		url: canonicalUrl(`/artists/${artist.slug}/`)
	};

	if (artist.albums && artist.albums.length > 0) {
		ld['album'] = artist.albums.map((album) => ({
			'@type': 'MusicAlbum',
			name: album.name,
			url: canonicalUrl(`/artists/${artist.slug}/${album.slug}/`)
		}));
	}

	if (artist.appearsOn && artist.appearsOn.length > 0) {
		ld['inAlbum'] = artist.appearsOn.map((compilation) => ({
			'@type': 'MusicAlbum',
			name: compilation.name,
			url: canonicalUrl(`/compilations/${compilation.slug}/`)
		}));
	}

	return ld;
}

/**
 * ItemList JSON-LD describing artists related to the current one, in
 * order from strongest to weakest relationship. Each entry is a MusicGroup
 * ListItem; `about` ties the list back to the source artist so search
 * engines understand the relationship rather than treating it as a
 * generic ranked list.
 */
export function jsonLdRelatedArtists(
	sourceArtist: { name: string; slug: string },
	relatedArtists: { name: string; slug: string }[]
) {
	return {
		'@context': 'https://schema.org',
		'@type': 'ItemList',
		about: {
			'@type': 'MusicGroup',
			name: sourceArtist.name,
			url: canonicalUrl(`/artists/${sourceArtist.slug}/`)
		},
		itemListElement: relatedArtists.map((artist, index) => ({
			'@type': 'ListItem',
			item: {
				'@type': 'MusicGroup',
				name: artist.name,
				url: canonicalUrl(`/artists/${artist.slug}/`)
			},
			position: index + 1
		})),
		name: `Artists related to ${sourceArtist.name}`,
		numberOfItems: relatedArtists.length
	};
}

/** MusicAlbum schema for an album page. */
export function jsonLdMusicAlbum(album: {
	name: string;
	slug: string;
	artistSlug: string;
	artistName: string;
	tracks?: { name: string; slug: string; number: number | null }[];
}) {
	const ld: Record<string, unknown> = {
		'@context': 'https://schema.org',
		'@type': 'MusicAlbum',
		byArtist: {
			'@type': 'MusicGroup',
			name: album.artistName,
			url: canonicalUrl(`/artists/${album.artistSlug}/`)
		},
		name: album.name,
		url: canonicalUrl(`/artists/${album.artistSlug}/${album.slug}/`)
	};

	if (album.tracks && album.tracks.length > 0) {
		ld['numTracks'] = album.tracks.length;
		ld['track'] = album.tracks.map((track) => ({
			'@type': 'MusicRecording',
			name: track.name,
			url: canonicalUrl(`/artists/${album.artistSlug}/${album.slug}/${track.slug}/`)
		}));
	}

	return ld;
}

/** MusicAlbum schema for a first-class comp/split release page: byArtist
 * carries every performer, and the track URLs live under /compilations/. */
export function jsonLdMusicCompilation(compilation: {
	name: string;
	slug: string;
	artists: { slug: string; name: string }[];
	tracks?: { slug: string; name: string }[];
}) {
	const ld: Record<string, unknown> = {
		'@context': 'https://schema.org',
		'@type': 'MusicAlbum',
		byArtist: compilation.artists.map((artist) => ({
			'@type': 'MusicGroup',
			name: artist.name,
			url: canonicalUrl(`/artists/${artist.slug}/`)
		})),
		name: compilation.name,
		url: canonicalUrl(`/compilations/${compilation.slug}/`)
	};

	if (compilation.tracks && compilation.tracks.length > 0) {
		ld['numTracks'] = compilation.tracks.length;
		ld['track'] = compilation.tracks.map((track) => ({
			'@type': 'MusicRecording',
			name: track.name,
			url: canonicalUrl(`/compilations/${compilation.slug}/${track.slug}/`)
		}));
	}

	return ld;
}

/** MusicRecording schema for a track page. Placement-aware: a comp
 * placement links inAlbum/track URL under /compilations/ (the release is
 * artist-anonymous), own-album placements resolve in the artist tree. */
export function jsonLdMusicRecording(track: {
	name: string;
	slug: string;
	artistSlug: string;
	artistName: string;
	albumSlug: string;
	albumName: string;
	isCompilation?: boolean;
}) {
	const albumUrl = track.isCompilation
		? canonicalUrl(`/compilations/${track.albumSlug}/`)
		: canonicalUrl(`/artists/${track.artistSlug}/${track.albumSlug}/`);
	const trackUrl = track.isCompilation
		? canonicalUrl(`/compilations/${track.albumSlug}/${track.slug}/`)
		: canonicalUrl(`/artists/${track.artistSlug}/${track.albumSlug}/${track.slug}/`);

	return {
		'@context': 'https://schema.org',
		'@type': 'MusicRecording',
		byArtist: {
			'@type': 'MusicGroup',
			name: track.artistName,
			url: canonicalUrl(`/artists/${track.artistSlug}/`)
		},
		inAlbum: {
			'@type': 'MusicAlbum',
			name: track.albumName,
			url: albumUrl
		},
		name: track.name,
		url: trackUrl
	};
}

/** BlogPosting schema for a news post. */
export function jsonLdBlogPosting(post: {
	title: string;
	slug: string;
	date: string;
	excerpt: string;
}) {
	const url = canonicalUrl(`/news/${post.slug}/`);
	return {
		'@context': 'https://schema.org',
		'@type': 'BlogPosting',
		author: {
			'@type': 'Organization',
			name: SITE_NAME,
			url: BASE_URL
		},
		datePublished: post.date,
		description: post.excerpt,
		headline: post.title,
		mainEntityOfPage: url,
		publisher: {
			'@type': 'Organization',
			name: SITE_NAME,
			url: BASE_URL
		},
		url
	};
}

/** BreadcrumbList JSON-LD for structured breadcrumb data. */
export function jsonLdBreadcrumb(items: { name: string; href?: string }[]) {
	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, index) => {
			const position = index + 1;
			if (item.href) {
				return {
					'@type': 'ListItem',
					item: canonicalUrl(item.href),
					name: item.name,
					position
				};
			}
			return {
				'@type': 'ListItem',
				name: item.name,
				position
			};
		})
	};
}
