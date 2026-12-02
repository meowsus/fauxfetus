<script lang="ts">
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { ArchiveList } from '@fauxfetus/ui';
	import { Breadcrumb } from '@fauxfetus/ui';
	import { CountLine } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Masthead } from '@fauxfetus/ui';
	import { compilationPath } from '#lib/helpers/paths.js';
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
	// ArchiveList's anchorPrefix places the letter waypoints (#compilations-…)
	// the index's own anchor nav links to.
	const breadcrumbItems = [{ href: resolve('/'), name: 'Home' }, { name: 'Compilations' }];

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

<Masthead title="compilations">
	<CountLine
		items={[
			{ count: data.releaseCount, label: 'release' },
			{ count: data.trackCount, label: 'track' }
		]}
	/>
</Masthead>

<ArchiveList
	anchorPrefix="compilations"
	items={data.compilations}
	toHref={(release: { name: string; slug: string }) => resolve(compilationPath(release.slug))}
/>
