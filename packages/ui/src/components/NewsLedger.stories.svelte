<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import NewsLedger from './NewsLedger.svelte';

	const posts = [
		{
			date: '2026-11-29',
			excerpt: 'The navbar now counts what it points at: artists, compilations, news.',
			slug: '2026-11-29-storybook-hygiene',
			title: 'Workbench hygiene and nav counts'
		},
		{
			date: '2026-11-12',
			excerpt: 'The shop is wired; DNS cutover is next on the list.',
			slug: '2026-11-12-shop-notes',
			title: 'Shop plumbing, part two'
		},
		{
			date: '2025-10-02',
			excerpt: 'The relaunch shipped: static, prerendered, and boring when it works.',
			slug: '2025-10-02-relaunch',
			title: 'The relaunch'
		}
	];

	const { Story } = defineMeta({
		component: NewsLedger,
		title: 'News/NewsLedger'
	});
</script>

<Story name="Year-led archive" asChild>
	<NewsLedger
		{posts}
		toHref={(entry: { date: string; excerpt: string; slug: string; title: string }) =>
			`/news/${entry.slug}`}
	/>
</Story>
