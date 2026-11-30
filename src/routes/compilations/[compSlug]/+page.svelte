<script lang="ts">
	import { asset, resolve } from '$app/paths';
	import type { PageData } from './$types';
	import Breadcrumb from '#lib/components/Breadcrumb.svelte';
	import TrackList from '#lib/components/TrackList.svelte';
	import RelatedArtistList from '#lib/components/RelatedArtistList.svelte';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdMusicCompilation,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';
	import JsonLd from '#lib/components/JsonLd.svelte';
	import { compilationZipPath } from '#lib/helpers/downloads.js';

	let { data }: { data: PageData } = $props();

	const formatCount = (value: number): string => value.toLocaleString('en-US');

	// Everything below derives from `data` (never plain const) so SvelteKit
	// navigation reuse can't serve one compilation's crumbs/SEO forever.
	const kindLabel = $derived(data.compilation.kind === 'split' ? 'split release' : 'compilation');
	const zipPath = $derived(compilationZipPath(data.compilation.slug));
	const breadcrumbItems = $derived([
		{ href: '/' as const, name: 'Home' },
		{ href: '/compilations' as const, name: 'Compilations' },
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

<div class="mast">
	<h1>{data.compilation.name}</h1>
	<p class="byline">
		<span class="who">
			{#if data.compilation.kind === 'split'}
				<!-- splits name their performers inline: "a split release between
			   X & Y" — the roll call below would repeat them needlessly -->
				a split release between
				{#each data.compilation.artists as artist, i (artist.slug)}
					{#if i > 0}{i === data.compilation.artists.length - 1 ? ' & ' : ', '}{/if}<a
						href={resolve(`artists/${artist.slug}`)}
					>
						{artist.name}
					</a>
				{/each}
			{:else}
				a {kindLabel} with <b class="tnum">{formatCount(data.compilation.artists.length)}</b>
				{data.compilation.artists.length === 1 ? 'artist' : 'artists'}
			{/if}
		</span>
		<!-- rel="external" is load-bearing: the dl/ sidecar is server-only PHP
			at fauxfetus.net/dl/ (404s during prerender); SvelteKit's crawler
			skips rel="external" links, silencing the [404] GET build spam. -->
		<a
			class="dl"
			download
			href={asset(zipPath as Parameters<typeof asset>[0])}
			rel="nofollow external"
		>
			download zip ↓
		</a>
	</p>
</div>

<TrackList tracks={data.compilation.tracks} />

{#if data.compilation.kind !== 'split'}
	<section class="afterthought" aria-labelledby="h-on-this">
		<h2 id="h-on-this" class="cap dim">Artists on this release</h2>
		<RelatedArtistList artists={data.compilation.artists} />
	</section>
{/if}

<style>
	/* split byline artist links carry the interaction voice: acid marks
   them as navigable instead of letting them read like the dim prose
   around them; comps render no links in .who, so this only touches
   splits, and the album/track mast credits keep their ink voice */
	.byline .who a {
		color: var(--acid);
	}

	/* the compilation performers roll call tucks in like the artist page's
   related line; splits skip it — their performers are named up top */
	.afterthought {
		margin-top: 3.2rem;
	}
</style>
