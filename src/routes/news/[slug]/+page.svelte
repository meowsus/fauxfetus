<script lang="ts">
	import { resolve } from '$app/paths';
	import { Breadcrumb } from '@fauxfetus/ui';
	import { formatDateLong } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Ledger } from '@fauxfetus/ui';
	import { Section } from '@fauxfetus/ui';
	import {
		canonicalUrl,
		jsonLdBlogPosting,
		jsonLdBreadcrumb,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const breadcrumbItems = $derived([
		{ href: resolve('/'), name: 'Home' },
		{ href: resolve('/news'), name: 'News' },
		{ name: data.post.title }
	]);

	const pageUrl = $derived(canonicalUrl(`/news/${data.post.slug}/`));
	const pageTitle = $derived(`${data.post.title} - Faux Fetus`);
	const pageDescription = $derived(data.post.excerpt);
	const ogTags = $derived(
		ogMeta({
			description: data.post.excerpt,
			title: data.post.title,
			type: 'article',
			url: pageUrl
		})
	);
	const postLd = $derived(
		jsonLdBlogPosting({
			date: data.post.date,
			excerpt: data.post.excerpt,
			slug: data.post.slug,
			title: data.post.title
		})
	);
	const breadcrumbLd = $derived(jsonLdBreadcrumb(breadcrumbItems));
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<link href={pageUrl} rel="canonical" />
	<meta content={data.post.date} property="article:published_time" />
	{#each Object.entries(ogTags) as [property, content] (property)}
		<meta {content} {property} />
	{/each}
</svelte:head>

<JsonLd html={jsonLdScript(postLd)} />
<JsonLd html={jsonLdScript(breadcrumbLd)} />

<Breadcrumb items={breadcrumbItems} />

<!-- the title header is deleted by design: the breadcrumb trail carries
     the page and the way back; this hidden h1 keeps the outline intact -->
<h1 class="vh">{data.post.title}</h1>

<p class="dateline"><time datetime={data.post.date}>{formatDateLong(data.post.date)}</time></p>

<div class="prose">
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- server-rendered markdown, trusted at build time -->
	{@html data.post.html}
</div>

<!-- rows pre-resolved by the load (barrel law; row keys bind rows to
     their frontmatter entry); a quiet post skips the section entirely -->
{#if data.mentionRows.length > 0}
	<Section label="New in the catalog" variant="tight">
		<Ledger rows={data.mentionRows} />
	</Section>
{/if}

<!-- the one way back: the post has no headline to leave from, so the
     page closes on the same quiet escape-hatch voice the error page uses -->
<p class="endcap"><a class="cap dim" href={resolve('/news')}>← all news</a></p>
