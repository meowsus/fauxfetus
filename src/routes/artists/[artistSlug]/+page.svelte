<script lang="ts">
	import type { PageData } from './$types';
	import Breadcrumb from '#lib/components/Breadcrumb.svelte';
	import AlbumList from '#lib/components/AlbumList.svelte';
	import ReleaseList from '#lib/components/ReleaseList.svelte';
	import RelatedArtistList from '#lib/components/RelatedArtistList.svelte';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdMusicGroup,
		jsonLdRelatedArtists,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';
	import JsonLd from '#lib/components/JsonLd.svelte';

	let { data }: { data: PageData } = $props();

	const formatCount = (value: number): string => value.toLocaleString('en-US');

	// These must be derived from `data` so they refresh when SvelteKit swaps
	// in new data for a same-route navigation (e.g. clicking a related
	// artist). A plain `const` would capture the first artist's data and
	// never update, leaving the breadcrumbs/SEO/JSON-LD stale.
	const albumCount = $derived(data.artist.albums.length);
	const trackCount = $derived(data.artist.albums.reduce((sum, album) => sum + album.trackCount, 0));
	const breadcrumbItems = $derived([
		{ href: '/' as const, name: 'Home' },
		{ href: '/artists' as const, name: 'Artists' },
		{ name: data.artist.name }
	]);

	const pageUrl = $derived(canonicalUrl(`/artists/${data.artist.slug}/`));
	const pageTitle = $derived(`${data.artist.name} - Faux Fetus`);
	const pageDescription = $derived(`Browse albums by ${data.artist.name} on Faux Fetus.`);
	const ogTags = $derived(
		ogMeta({
			description: pageDescription,
			title: pageTitle,
			url: pageUrl
		})
	);
	const musicGroupLd = $derived(
		jsonLdMusicGroup({
			albums: data.artist.albums.map((a) => ({
				name: a.name,
				slug: a.slug
			})),
			appearsOn: data.artist.appearsOn.map((release) => ({
				kind: release.kind,
				name: release.name,
				slug: release.slug
			})),
			name: data.artist.name,
			slug: data.artist.slug
		})
	);
	const breadcrumbLd = $derived(jsonLdBreadcrumb(breadcrumbItems));
	const relatedArtistsLd = $derived(
		data.recommendedArtists.length > 0
			? jsonLdRelatedArtists(
					{ name: data.artist.name, slug: data.artist.slug },
					data.recommendedArtists
				)
			: null
	);
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<link href={pageUrl} rel="canonical" />
	{#each Object.entries(ogTags) as [property, content] (property)}
		<meta {content} {property} />
	{/each}
</svelte:head>

<JsonLd html={jsonLdScript(musicGroupLd)} />
<JsonLd html={jsonLdScript(breadcrumbLd)} />
{#if relatedArtistsLd}
	<JsonLd html={jsonLdScript(relatedArtistsLd)} />
{/if}

<Breadcrumb items={breadcrumbItems} />

<div class="mast">
	<h1>{data.artist.name}</h1>
	<p class="sub">
		<b>{formatCount(albumCount)}</b>
		{albumCount === 1 ? 'album' : 'albums'} ·
		<b>{formatCount(trackCount)}</b>
		{trackCount === 1 ? 'track' : 'tracks'}
	</p>
</div>

<section aria-labelledby="h-albums">
	<h2 id="h-albums" class="lbl">Albums</h2>
	<AlbumList albums={data.artist.albums} />
</section>

{#if data.artist.appearsOn.length > 0}
	<section class="afterthought" aria-labelledby="h-appears">
		<h2 id="h-appears" class="cap dim">Appears on</h2>
		<ReleaseList releases={data.artist.appearsOn} />
	</section>
{/if}

{#if data.recommendedArtists.length > 0}
	<section class="afterthought" aria-labelledby="h-related">
		<h2 id="h-related" class="cap dim">Related artists</h2>
		<RelatedArtistList artists={data.recommendedArtists} />
	</section>
{/if}

<style>
	section {
		margin-top: 4.5rem;
	}

	/* the related line is an afterthought: it tucks in sooner than the
	   album ledger, and its label wears the metadata voice, not the .lbl */
	.afterthought {
		margin-top: 3.2rem;
	}
</style>
