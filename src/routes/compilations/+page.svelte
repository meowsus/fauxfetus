<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';
	import Breadcrumb from '#lib/components/Breadcrumb.svelte';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdCollectionPage,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';
	import JsonLd from '#lib/components/JsonLd.svelte';

	let { data }: { data: PageData } = $props();

	const breadcrumbItems = [{ href: '/' as const, name: 'Home' }, { name: 'Compilations' }];

	/** Thousands separators so counts read with digit grouping: 3,532 — not 3532. */
	const formatCount = (value: number): string => value.toLocaleString('en-US');

	const pageUrl = canonicalUrl('/compilations/');
	const pageTitle = 'Compilations';
	const pageDescription =
		'Browse the compilation and split releases on Faux Fetus, with every performing artist linked back to their own catalog page.';
	const ogTags = ogMeta({
		description: pageDescription,
		title: pageTitle,
		url: pageUrl
	});
	const collectionLd = jsonLdCollectionPage(pageUrl, 'Compilations');
	const breadcrumbLd = jsonLdBreadcrumb(breadcrumbItems);
</script>

<svelte:head>
	<title>{pageTitle} - Faux Fetus</title>
	<meta name="description" content={pageDescription} />
	<link href={pageUrl} rel="canonical" />
	{#each Object.entries(ogTags) as [property, content] (property)}
		<meta {content} {property} />
	{/each}
</svelte:head>

<JsonLd html={jsonLdScript(collectionLd)} />
<JsonLd html={jsonLdScript(breadcrumbLd)} />

<Breadcrumb items={breadcrumbItems} />

<div class="mast">
	<h1>compilations</h1>
	<p class="sub">
		<b>{formatCount(data.releaseCount)}</b> releases · <b>{formatCount(data.trackCount)}</b> tracks
	</p>
</div>

<ol class="releases">
	{#each data.compilations as release (release.slug)}
		<li>
			<a href={resolve(`compilations/${release.slug}`)}>{release.name}</a>
			<span class="facts tnum dim">
				<span class="cap">{release.kind}</span>
				{release.artistCount}
				{release.artistCount === 1 ? 'artist' : 'artists'} ·
				{release.trackCount}
				{release.trackCount === 1 ? 'track' : 'tracks'}
			</span>
		</li>
	{/each}
</ol>

<style>
	ol.releases {
		list-style: none;
		padding: 0;
	}

	ol.releases li {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		column-gap: 0.75rem;
	}

	ol.releases li + li {
		margin-top: 0.4rem;
	}

	/* the kind voice (compilation|split) stays metadata-quiet; the row is
	   led by the release name link */
	ol.releases .facts {
		font-size: 0.85rem;
	}
</style>
