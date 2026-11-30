<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';
	import { SvelteMap } from 'svelte/reactivity';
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

	/** Letter bin = first character of the name, with “The” prefixes ignored —
	 *  'The Cold Lamper / J. Mono Split' files under C. catalog.json ships
	 *  compilations pre-sorted on this same stripped key (CatalogBuilder), so
	 *  insertion order keeps every bin alphabetical with “The …” names in
	 *  their stripped position. Non A–Z bucket under '#'. */
	const letterFor = (name: string): string => {
		const first = name
			.replace(/^the\s+/i, '')
			.charAt(0)
			.toUpperCase();
		return /[A-Z]/.test(first) ? first : '#';
	};

	const anchorFor = (letter: string): string =>
		letter === '#' ? 'compilations-other' : `compilations-${letter.toLowerCase()}`;

	const groups = $derived.by(() => {
		const map = new SvelteMap<string, typeof data.compilations>();
		for (const release of data.compilations) {
			const letter = letterFor(release.name);
			const bucket = map.get(letter) ?? [];
			bucket.push(release);
			map.set(letter, bucket);
		}
		return [...map.entries()];
	});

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

<ol class="letters">
	{#each groups as [letter, group] (letter)}
		<li>
			<h2 id={anchorFor(letter)} class="cap dim tnum">{letter}</h2>
			<ul class="names">
				{#each group as release (release.slug)}
					<li>
						<a href={resolve(`compilations/${release.slug}`)}>{release.name}</a>
						<span class="facts dim tnum">
							<span class="cap">{release.kind}</span>
							{release.trackCount}
							{release.trackCount === 1 ? 'track' : 'tracks'}
						</span>
					</li>
				{/each}
			</ul>
		</li>
	{/each}
</ol>
