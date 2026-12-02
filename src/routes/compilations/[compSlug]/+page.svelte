<script lang="ts">
	import type { Track } from '@fauxfetus/data-generator';
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { Breadcrumb } from '@fauxfetus/ui';
	import { DownloadLink } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Masthead } from '@fauxfetus/ui';
	import { RelatedArtistList } from '@fauxfetus/ui';
	import { ReleaseByline } from '@fauxfetus/ui';
	import { Section } from '@fauxfetus/ui';
	import { TrackList } from '@fauxfetus/ui';
	import { compilationZipHref } from '#lib/helpers/downloads.js';
	import { artistPath, trackPath } from '#lib/helpers/paths.js';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdMusicCompilation,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';

	let { data }: { data: PageData } = $props();

	// Everything below derives from `data` (never plain const) so SvelteKit
	// navigation reuse can't serve one compilation's crumbs/SEO forever.
	// URL law stays app-side now: placements resolve here (builders +
	// resolve()); the ui pieces take pre-resolved hrefs verbatim.
	const kindLabel = $derived(data.compilation.kind === 'split' ? 'split release' : 'compilation');
	const zipHref = $derived(compilationZipHref(data.compilation.slug));
	const breadcrumbItems = $derived([
		{ href: resolve('/'), name: 'Home' },
		{ href: resolve('/compilations'), name: 'Compilations' },
		{ name: data.compilation.name }
	]);

	const pageUrl = $derived(canonicalUrl(`compilations/${data.compilation.slug}/`));
	const pageTitle = $derived(`${data.compilation.name} - Faux Fetus`);
	const pageDescription = $derived(
		`Listen to the ${kindLabel} ${data.compilation.name} — ${data.compilation.artists.length} artists, ${data.compilation.tracks.length} tracks — on Faux Fetus.`
	);
	const ogTags = $derived(
		ogMeta({
			description: pageDescription,
			title: pageTitle,
			url: pageUrl
		})
	);
	const compilationLd = $derived(
		jsonLdMusicCompilation({
			artists: data.compilation.artists,
			name: data.compilation.name,
			slug: data.compilation.slug,
			tracks: data.compilation.tracks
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

<JsonLd html={jsonLdScript(compilationLd)} />
<JsonLd html={jsonLdScript(breadcrumbLd)} />

<Breadcrumb items={breadcrumbItems} />

<Masthead title={data.compilation.name}>
	<ReleaseByline
		artists={data.compilation.artists}
		kind={data.compilation.kind}
		toArtistHref={(artist: { name: string; slug: string }) => resolve(artistPath(artist.slug))}
	>
		<DownloadLink href={zipHref} kind="zip" />
	</ReleaseByline>
</Masthead>

<TrackList tracks={data.compilation.tracks} toHref={(track: Track) => resolve(trackPath(track))} />

{#if data.compilation.kind !== 'split'}
	<!-- the compilation performers roll call tucks in like the artist
		page's related line; splits skip it — their performers are named
		up top -->
	<Section after label="Artists on this release" voice="cap">
		<RelatedArtistList
			artists={data.compilation.artists}
			toHref={(artist: { name: string; slug: string }) => resolve(artistPath(artist.slug))}
		/>
	</Section>
{/if}
