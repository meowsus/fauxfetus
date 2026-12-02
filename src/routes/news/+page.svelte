<script lang="ts">
	import { resolve } from '$app/paths';
	import { CountLine } from '@fauxfetus/ui';
	import { Breadcrumb } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Masthead } from '@fauxfetus/ui';
	import { NewsLedger } from '@fauxfetus/ui';
	import { newsPath } from '#lib/helpers/paths.js';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdCollectionPage,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const pageUrl = canonicalUrl('/news/');
	const pageTitle = 'News';
	const pageDescription = 'Every update to Faux Fetus: releases, fixes, and assorted ramblings.';
	const ogTags = ogMeta({
		description: pageDescription,
		title: pageTitle,
		url: pageUrl
	});
	const breadcrumb = [{ href: resolve('/'), name: 'Home' }, { name: 'News' }];
	const collectionLd = jsonLdCollectionPage(pageUrl, 'News');
	const breadcrumbLd = jsonLdBreadcrumb(breadcrumb);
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

<Breadcrumb items={breadcrumb} />

<Masthead title="news">
	<CountLine
		items={[
			{ after: 'since the relaunch', count: data.posts.length, label: 'post' },
			{ after: 'every one, nothing trimmed' }
		]}
	/>
</Masthead>

<NewsLedger
	posts={data.posts}
	toHref={(entry: { date: string; excerpt: string; slug: string; title: string }) =>
		resolve(newsPath(entry.slug))}
/>
