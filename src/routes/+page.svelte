<script lang="ts">
	import { resolve } from '$app/paths';
	import { CountLine } from '@fauxfetus/ui';
	import { Hero } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Ledger } from '@fauxfetus/ui';
	import { NewsTeaser } from '@fauxfetus/ui';
	import { Section } from '@fauxfetus/ui';
	import { newsPath } from '#lib/helpers/paths.js';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdScript,
		jsonLdWebsite,
		ogMeta
	} from '#lib/helpers/seo.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const pageUrl = canonicalUrl('/');
	const pageTitle = 'Faux Fetus: Experimental Music Collective';
	const pageDescription =
		"A collection of experimental music you never heard of or even want to listen to made by people you don't care about.";
	const ogTags = ogMeta({
		description: pageDescription,
		title: pageTitle,
		type: 'website',
		url: pageUrl
	});
	const webSiteLd = jsonLdWebsite();
	const breadcrumbLd = jsonLdBreadcrumb([{ href: '/', name: 'Home' }]);
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<link href={pageUrl} rel="canonical" />
	{#each Object.entries(ogTags) as [property, content] (property)}
		<meta {content} {property} />
	{/each}
</svelte:head>

<JsonLd html={jsonLdScript(webSiteLd)} />
<JsonLd html={jsonLdScript(breadcrumbLd)} />

<Hero eyebrow="an experimental music collective" tagline={pageDescription}>
	<CountLine
		items={[
			{ count: data.artistCount, label: 'artist' },
			{ count: data.albumCount, label: 'album' },
			{ count: data.trackCount, label: 'track' }
		]}
		voice="counts"
	/>
</Hero>

<Section label="Recently added">
	<p class="note">Everything to land in the catalog since the site's reconception, newest first.</p>
	<!-- the load pre-shapes Ledger rows (barrel law — the page never
	     resolves paths); the page owns the quiet fallback -->
	{#if data.recentGroups.length > 0}
		<Ledger groups={data.recentGroups} />
	{:else}
		<p>Nothing new announced. Check the news for the latest.</p>
	{/if}
</Section>

<!-- the side-two pause: this opener's deep rhythm is homepage-only page
	grammar riding Section's class escape hatch (the incoming beat is
	deliberately not the shared page beat); the index link rides the
	header's right edge — Section's aside snippet, release-byline grammar -->
<Section class="news" label="News">
	{#snippet aside()}
		<a class="cap dim" href={resolve('news/')}>all news →</a>
	{/snippet}
	<NewsTeaser
		posts={data.recentPosts}
		toHref={(entry: { date: string; excerpt: string; slug: string; title: string }) =>
			resolve(newsPath(entry.slug))}
	/>
</Section>
