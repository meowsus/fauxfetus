<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { canonicalUrl, ogMeta } from '#lib/helpers/seo.js';
	import { Masthead } from '@fauxfetus/ui';

	const status = page.status;
	const message = $derived(page.error?.message ?? 'Page not found');

	const pageTitle = status === 404 ? '404 - Page Not Found' : `${status} - Error`;
	const pageDescription =
		status === 404 ? 'The page you are looking for does not exist.' : 'Something went wrong.';
	const pageUrl = canonicalUrl(page.url.pathname);
	const ogTags = ogMeta({
		description: pageDescription,
		title: pageTitle,
		url: pageUrl
	});
</script>

<svelte:head>
	<title>{pageTitle} | Faux Fetus</title>
	<meta name="description" content={pageDescription} />
	<meta name="robots" content="noindex, follow" />
	<link href={pageUrl} rel="canonical" />
	{#each Object.entries(ogTags) as [property, content] (property)}
		<meta {content} {property} />
	{/each}
</svelte:head>

<Masthead compact title={String(status)} />
<p class="note">{message}</p>
<p class="endcap"><a class="cap dim" href={resolve('/')}>← Home</a></p>

<style>
	.note {
		margin-top: 1.4rem;
		max-width: 46ch;
	}
</style>
