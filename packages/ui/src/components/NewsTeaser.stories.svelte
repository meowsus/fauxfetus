<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import NewsTeaser from './NewsTeaser.svelte';

	const posts = [
		{
			date: '2026-11-29',
			excerpt: 'The navbar now counts what it points at: artists, compilations, news.',
			slug: '2026-11-29-storybook-hygiene',
			title: 'Workbench hygiene and nav counts'
		},
		{
			date: '2026-11-24',
			excerpt: 'Static Bloom joins Low Orbit on the shelf; the ledger grows a row.',
			slug: '2026-11-24-new-album',
			title: 'New album: Phosphor Veil'
		}
	];

	const { Story } = defineMeta({
		component: NewsTeaser,
		title: 'Homepage/NewsTeaser'
	});
</script>

<Story name="Front page, three across at width" asChild>
	<NewsTeaser
		{posts}
		toHref={(entry: { date: string; excerpt: string; slug: string; title: string }) =>
			`/news/${entry.slug}`}
	/>
</Story>

<Story name="Quiet fallback" asChild>
	<NewsTeaser
		posts={[]}
		toHref={(entry: { date: string; excerpt: string; slug: string; title: string }) =>
			`/news/${entry.slug}`}
	/>
</Story>
