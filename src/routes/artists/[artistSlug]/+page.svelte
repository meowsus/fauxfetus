<script lang="ts">
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { Breadcrumb } from '@fauxfetus/ui';
	import { CountLine } from '@fauxfetus/ui';
	import { JsonLd } from '@fauxfetus/ui';
	import { Ledger } from '@fauxfetus/ui';
	import { Masthead } from '@fauxfetus/ui';
	import { RelatedArtistList } from '@fauxfetus/ui';
	import { Section } from '@fauxfetus/ui';
	import { albumPath, artistPath, compilationPath } from '#lib/helpers/paths.js';
	import {
		canonicalUrl,
		jsonLdBreadcrumb,
		jsonLdMusicGroup,
		jsonLdRelatedArtists,
		jsonLdScript,
		ogMeta
	} from '#lib/helpers/seo.js';

	let { data }: { data: PageData } = $props();

	// These must be derived from `data` so they refresh when SvelteKit swaps
	// in new data for a same-route navigation (e.g. clicking a related
	// artist). A plain `const` would capture the first artist's data and
	// never update, leaving the breadcrumbs/SEO/JSON-LD stale.
	const albumCount = $derived(data.artist.albums.length);
	const compilationCount = $derived(
		data.artist.appearsOn.filter((release) => release.kind === 'compilation').length
	);
	const splitCount = $derived(
		data.artist.appearsOn.filter((release) => release.kind === 'split').length
	);
	// Own-album tracks plus the artist's comp/split placements — every
	// track by this artist in the catalog.
	const trackCount = $derived(
		data.artist.albums.reduce((sum, album) => sum + album.trackCount, 0) +
			data.artist.placementTrackCount
	);
	const breadcrumbItems = $derived([
		{ href: resolve('/'), name: 'Home' },
		{ href: resolve('/artists'), name: 'Artists' },
		{ name: data.artist.name }
	]);

	const pageUrl = $derived(canonicalUrl(`/artists/${data.artist.slug}/`));
	const pageTitle = $derived(`${data.artist.name} - Faux Fetus`);
	const pageDescription = $derived(`Browse albums by ${data.artist.name} on Faux Fetus.`);
	const ogTags = $derived(
		ogMeta({
			description: pageDescription,
			title: pageTitle,
			url: pageUrl
		})
	);
	const musicGroupLd = $derived(
		jsonLdMusicGroup({
			albums: data.artist.albums.map((a) => ({
				name: a.name,
				slug: a.slug
			})),
			appearsOn: data.artist.appearsOn.map((release) => ({
				kind: release.kind,
				name: release.name,
				slug: release.slug
			})),
			name: data.artist.name,
			slug: data.artist.slug
		})
	);
	const breadcrumbLd = $derived(jsonLdBreadcrumb(breadcrumbItems));
	const relatedArtistsLd = $derived(
		data.recommendedArtists.length > 0
			? jsonLdRelatedArtists(
					{ name: data.artist.name, slug: data.artist.slug },
					data.recommendedArtists
				)
			: null
	);

	// toHref laws for the catalog lists (pure builder + resolve: data-free,
	// so these stay stable across same-route data swaps). Ledger release
	// rows are a placement union: own albums resolve into the artist tree,
	// appears-on releases into /compilations/.
	type ReleaseRef = (typeof data.artist.albums)[number] | (typeof data.artist.appearsOn)[number];
	const toAlbumHref = (release: ReleaseRef) =>
		resolve(
			'kind' in release
				? compilationPath(release.slug)
				: albumPath(release.artistSlug, release.slug)
		);
	const toArtistHref = (artist: { name: string; slug: string }) => resolve(artistPath(artist.slug));

	// The release indexes as pre-resolved Ledger rows; the appears-on rows
	// are tag-free — the row's section (Compilations vs Splits) carries the
	// placement now. All stay $derived: same-route navigation refetches
	// data.artist and the row hrefs rebuild from the new data (plain consts
	// would go stale on a related-artist click).
	const albumRows = $derived(
		data.artist.albums.map((album) => ({
			href: toAlbumHref(album),
			name: album.name,
			trackCount: album.trackCount
		}))
	);
	const compRows = $derived(
		data.artist.appearsOn
			.filter((release) => release.kind === 'compilation')
			.map((release) => ({
				href: toAlbumHref(release),
				name: release.name,
				trackCount: release.trackCount
			}))
	);
	const splitRows = $derived(
		data.artist.appearsOn
			.filter((release) => release.kind === 'split')
			.map((release) => ({
				href: toAlbumHref(release),
				name: release.name,
				trackCount: release.trackCount
			}))
	);
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<link href={pageUrl} rel="canonical" />
	{#each Object.entries(ogTags) as [property, content] (property)}
		<meta {content} {property} />
	{/each}
</svelte:head>

<JsonLd html={jsonLdScript(musicGroupLd)} />
<JsonLd html={jsonLdScript(breadcrumbLd)} />
{#if relatedArtistsLd}
	<JsonLd html={jsonLdScript(relatedArtistsLd)} />
{/if}

<Breadcrumb items={breadcrumbItems} />

<Masthead title={data.artist.name}>
	<!-- Every relevant stat; CountLine drops zero-count segments, so a
    comp-only artist reads "1 Compilation, 2 Tracks" with no "0 Albums" -->
	<CountLine
		items={[
			{ count: albumCount, label: 'album' },
			{ count: compilationCount, label: 'compilation' },
			{ count: splitCount, label: 'split' },
			{ count: trackCount, label: 'track' }
		]}
	/>
</Masthead>

{#if albumRows.length > 0}
	<Section label="Albums" variant="tight">
		<Ledger rows={albumRows} />
	</Section>
{/if}

{#if compRows.length > 0}
	<Section label="Compilations" variant="tight">
		<Ledger rows={compRows} />
	</Section>
{/if}

{#if splitRows.length > 0}
	<Section label="Splits" variant="tight">
		<Ledger rows={splitRows} />
	</Section>
{/if}

{#if data.recommendedArtists.length > 0}
	<!-- the related line is an afterthought: it tucks in sooner than the
	   ledgers, and its label wears the metadata voice, not the .lbl -->
	<Section after label="Related artists" voice="cap">
		<RelatedArtistList artists={data.recommendedArtists} toHref={toArtistHref} />
	</Section>
{/if}
