<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import type { SearchIndexEntry } from '@fauxfetus/data-generator';
	import Navbar from './Navbar/index.svelte';

	// The Navbar is context-free since the dock rework (nav = links only);
	// the story passes plain fixture hrefs — URL law stays app-side on the
	// real site — and a fixture search closure.
	const { Story } = defineMeta({
		component: Navbar,
		title: 'Global/Navbar'
	});
</script>

<Story name="Header with nav and search" asChild>
	<Navbar
		items={[
			{ href: '/artists/', label: 'Artists (24)' },
			{ href: '/compilations/', label: 'Compilations (6)' },
			{ href: '/news/', label: 'News (38)' }
		]}
		markHref="/"
		markSrc="/icons/mark.svg"
		toSearchHref={(entry: SearchIndexEntry) => `/artists/${entry.slug}`}
	/>
</Story>
