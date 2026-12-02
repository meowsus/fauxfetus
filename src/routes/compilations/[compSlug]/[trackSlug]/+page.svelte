<script lang="ts">
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { Breadcrumb } from '@fauxfetus/ui';
	import { DownloadLink } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Masthead } from '@fauxfetus/ui';
	import { MetadataTable } from '@fauxfetus/ui';
	import { NowPlaying } from '@fauxfetus/ui';
	import { ReleaseByline } from '@fauxfetus/ui';
	import { trackAudioHref } from '#lib/helpers/downloads.js';
	import { artistPath, compilationPath } from '#lib/helpers/paths.js';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdMusicRecording,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';

	let { data }: { data: PageData } = $props();

	// The page's subject is what the persistent pill is playing — that
	// logic (current-row test + loadPlaylist) lives inside NowPlaying now.

	// Same data-swapping discipline as the album track page: everything
	// below derives from `data` so a same-component navigation can't leave
	// stale breadcrumbs/SEO behind. URL law is app-side: every placement
	// (comp archive, track mp3) resolves here through the builder helpers
	// + kit's resolve(); the ui pieces take the resolved hrefs verbatim.
	const artistHref = $derived(resolve(artistPath(data.track.artistSlug)));
	const compHref = $derived(resolve(compilationPath(data.track.albumSlug)));
	const audioFilename = $derived(data.track.audioUrl.split('/').pop() ?? 'track.mp3');
	const audioHref = $derived(trackAudioHref(data.track.audioUrl));
	const trackNumber = $derived(data.track.number ?? data.startIndex + 1);
	const bylineArtists = $derived([{ name: data.track.artistName, slug: data.track.artistSlug }]);

	const breadcrumbItems = $derived([
		{ href: resolve('/'), name: 'Home' },
		{ href: resolve('/compilations'), name: 'Compilations' },
		{ href: compHref, name: data.track.albumName },
		{ name: data.track.name }
	]);

	const pageUrl = $derived(
		canonicalUrl(`compilations/${data.track.albumSlug}/${data.track.slug}/`)
	);
	const pageTitle = $derived(`${data.track.name} by ${data.track.artistName} - Faux Fetus`);
	const pageDescription = $derived(
		`Listen to ${data.track.name} by ${data.track.artistName} from the release ${data.track.albumName} on Faux Fetus.`
	);
	const ogTags = $derived(
		ogMeta({
			description: pageDescription,
			title: pageTitle,
			url: pageUrl
		})
	);
	const trackLd = $derived(
		jsonLdMusicRecording({
			albumName: data.track.albumName,
			albumSlug: data.track.albumSlug,
			artistName: data.track.artistName,
			artistSlug: data.track.artistSlug,
			isCompilation: true,
			name: data.track.name,
			slug: data.track.slug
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

<JsonLd html={jsonLdScript(trackLd)} />
<JsonLd html={jsonLdScript(breadcrumbLd)} />

<Breadcrumb items={breadcrumbItems} />

<Masthead title={data.track.name}>
	<ReleaseByline
		artists={bylineArtists}
		kind="own"
		toArtistHref={(artist: { name: string; slug: string }) => resolve(artistPath(artist.slug))}
	>
		<DownloadLink filename={audioFilename} href={audioHref} kind="mp3" />
	</ReleaseByline>
</Masthead>

<NowPlaying playlist={data.playlist} startIndex={data.startIndex} track={data.track} />

<MetadataTable
	links={{ album: compHref, artist: artistHref }}
	metadata={data.metadata}
	trackLabel="{trackNumber} of {data.playlist.length}"
/>
