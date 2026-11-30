<script lang="ts">
	import { resolve } from '$app/paths';
	import Breadcrumb from '#lib/components/Breadcrumb.svelte';
	import JsonLd from '#lib/components/JsonLd.svelte';
	import { formatDateLong } from '#lib/helpers/format-date.js';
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
		{ href: '/' as const, name: 'Home' },
		{ href: '/news' as const, name: 'News' },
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

<div class="kicker tnum">
	<a class="cap dim" href={resolve('news/')}>News</a>
	<div class="right">
		<time class="cap dim" datetime={data.post.date}>{formatDateLong(data.post.date)}</time>
	</div>
</div>

<div class="mast">
	<h1>{data.post.title}</h1>
</div>

<div class="prose">
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- server-rendered markdown, trusted at build time -->
	{@html data.post.html}
</div>

{#if data.post.music.length > 0}
	<section aria-labelledby="h-music">
		<h2 id="h-music" class="lbl">New in the catalog</h2>
		<ul class="music">
			{#each data.post.music as group, gi (gi)}
				{#if 'artistSlug' in group}
					<li>
						<a href={resolve(`artists/${group.artistSlug}`)}>{group.artistName}</a>
						{#if group.albums.length > 0}
							<span class="albs">
								{#each group.albums as album (album.slug)}
									<a href={resolve(`artists/${group.artistSlug}/${album.slug}`)}>
										— {album.name}
										<span class="track-count">
											· {album.trackCount}
											{album.trackCount === 1 ? 'track' : 'tracks'}
										</span>
									</a>
								{/each}
							</span>
						{/if}
					</li>
				{:else}
					{#each group.releases as release (release.slug)}
						<li>
							<a href={resolve(`compilations/${release.slug}`)}>{release.name}</a>
							<small>{release.kind}</small>
							<span class="track-count">
								· {release.trackCount}
								{release.trackCount === 1 ? 'track' : 'tracks'}
							</span>
						</li>
					{/each}
				{/if}
			{/each}
		</ul>
	</section>
{/if}

<style>
	section {
		margin-top: 4.5rem;
	}
</style>
