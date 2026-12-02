<script lang="ts">
	import type { Track } from '@fauxfetus/data-generator';
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { Breadcrumb } from '@fauxfetus/ui';
	import { DownloadLink } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Masthead } from '@fauxfetus/ui';
	import { ReleaseByline } from '@fauxfetus/ui';
	import { TrackList } from '@fauxfetus/ui';
	import { albumZipHref } from '#lib/helpers/downloads.js';
	import { artistPath, trackPath } from '#lib/helpers/paths.js';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdMusicAlbum,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';

	let { data }: { data: PageData } = $props();

	// URL law stays app-side now: placements resolve here (builders +
	// resolve()); the ui pieces take pre-resolved hrefs verbatim.
	// All of the following depend on `data`, which SvelteKit updates in place
	// when navigating between albums under the same artist (or otherwise
	// reusing this page component). A plain `const` would capture the first
	// album's data and go stale, so these must be `$derived`.
	const artistHref = $derived(resolve(artistPath(data.album.artistSlug)));
	const zipHref = $derived(albumZipHref(data.album.artistSlug, data.album.slug));
	const bylineArtists = $derived([{ name: data.album.artistName, slug: data.album.artistSlug }]);
	const breadcrumbItems = $derived([
		{ href: resolve('/'), name: 'Home' },
		{ href: resolve('/artists'), name: 'Artists' },
		{ href: artistHref, name: data.album.artistName },
		{ name: data.album.name }
	]);

	const pageUrl = $derived(canonicalUrl(`artists/${data.album.artistSlug}/${data.album.slug}/`));
	const pageTitle = $derived(`${data.album.name} by ${data.album.artistName} - Faux Fetus`);
	const pageDescription = $derived(
		`Listen to tracks from the album ${data.album.name} by ${data.album.artistName} on Faux Fetus.`
	);
	const ogTags = $derived(
		ogMeta({
			description: pageDescription,
			title: pageTitle,
			url: pageUrl
		})
	);
	const albumLd = $derived(
		jsonLdMusicAlbum({
			artistName: data.album.artistName,
			artistSlug: data.album.artistSlug,
			name: data.album.name,
			slug: data.album.slug,
			tracks: data.album.tracks.map((t) => ({
				name: t.name,
				number: t.number,
				slug: t.slug
			}))
		})
	);
	const breadcrumbLd = $derived(jsonLdBreadcrumb(breadcrumbItems));
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<link href={pageUrl} rel="canonical" />
	{#each Object.entries(ogTags) as [property, content] (property)}
		<meta {content} {property} />
	{/each}
</svelte:head>

<JsonLd html={jsonLdScript(albumLd)} />
<JsonLd html={jsonLdScript(breadcrumbLd)} />

<Breadcrumb items={breadcrumbItems} />

<Masthead title={data.album.name}>
	<ReleaseByline
		artists={bylineArtists}
		kind="own"
		toArtistHref={(artist: { name: string; slug: string }) => resolve(artistPath(artist.slug))}
	>
		<DownloadLink href={zipHref} kind="zip" />
	</ReleaseByline>
</Masthead>

<TrackList tracks={data.album.tracks} toHref={(track: Track) => resolve(trackPath(track))} />
