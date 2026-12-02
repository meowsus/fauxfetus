<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import Search from './Search.svelte';

	// Search stays presentational: the entry-link placement law lives
	// app-side and arrives via the toSearchHref closure (fixtures here).
	import type { SearchIndexEntry } from '@fauxfetus/data-generator';

	const { Story } = defineMeta({
		component: Search,
		title: 'Global/Search'
	});
</script>

<Story name="Search field over the real catalog index" asChild>
	<Search toSearchHref={(entry: SearchIndexEntry) => `/artists/${entry.slug}`} />
</Story>
