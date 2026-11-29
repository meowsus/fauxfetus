<script lang="ts">
	import type { PageData } from './$types';
	import Breadcrumb from '#lib/components/Breadcrumb.svelte';
	import ArtistList from '#lib/components/ArtistList.svelte';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdCollectionPage,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';
	import JsonLd from '#lib/components/JsonLd.svelte';

	let { data }: { data: PageData } = $props();

	const breadcrumbItems = [{ href: '/' as const, name: 'Home' }, { name: 'Artists' }];

	/** Thousands separators so counts read with digit grouping: 3,532 — not 3532. */
	const formatCount = (value: number): string => value.toLocaleString('en-US');

	const pageUrl = canonicalUrl('/artists/');
	const pageTitle = 'Artists';
	const pageDescription = 'Browse the collection of experimental music artists on Faux Fetus.';
	const ogTags = ogMeta({
		description: pageDescription,
		title: pageTitle,
		url: pageUrl
	});
	const collectionLd = jsonLdCollectionPage(pageUrl, 'Artists');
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
	<h1>artists</h1>
	<p class="sub">
		<b>{formatCount(data.artistCount)}</b> artists · <b>{formatCount(data.albumCount)}</b> albums ·
		<b>{formatCount(data.compilationCount)}</b>
		{data.compilationCount === 1 ? 'compilation' : 'compilations'}
	</p>
</div>

<ArtistList artists={data.artists} />
