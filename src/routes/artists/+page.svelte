<script lang="ts">
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { ArchiveList } from '@fauxfetus/ui';
	import { Breadcrumb } from '@fauxfetus/ui';
	import { CountLine } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Masthead } from '@fauxfetus/ui';
	import { artistPath } from '#lib/helpers/paths.js';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdCollectionPage,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';

	let { data }: { data: PageData } = $props();

	// All hrefs resolve at render (this page's store): kit resolve() emits a
	// page-relative URL that stays correct for anchors prerendered with it.
	// ArchiveList's anchorPrefix places the letter waypoints (#artists-…) the
	// index's own anchor nav links to.
	const breadcrumbItems = [{ href: resolve('/'), name: 'Home' }, { name: 'Artists' }];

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

<Masthead title="artists">
	<!-- the index mast names the archive's scope only; per-artist depth
	     lives beside each row (and per-release on the pages themselves) -->
	<CountLine items={[{ count: data.artistCount, label: 'artist' }]} />
</Masthead>

<ArchiveList
	anchorPrefix="artists"
	items={data.artists}
	toHref={(artist: { name: string; slug: string }) => resolve(artistPath(artist.slug))}
/>
