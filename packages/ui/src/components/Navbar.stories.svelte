<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import type { SearchIndexEntry } from '@fauxfetus/data-generator';
	import { defaultPlayerActions, type PlayerState } from '@fauxfetus/ui';
	import { writable } from 'svelte/store';
	import Navbar from './Navbar/index.svelte';

	// Navbar reads the player context in its initialisation; the workbench
	// seeds empty defaults. URL law is app-side on the real site — the
	// story passes plain fixture hrefs and a fixture search closure.
	const playerStore = writable<PlayerState>({
		allTracks: [],
		currentTrackIndex: null,
		isLoading: false,
		isPlaying: false,
		isRadio: false,
		playlist: []
	});
	const actionsStore = writable(defaultPlayerActions);

	const { Story } = defineMeta({
		component: Navbar,
		title: 'Global/Navbar'
	});
</script>

<script lang="ts">
	// Same lifecycle rule: setPlayerContext*/setPlayerActions wrap setContext
	// and must run during component initialisation, so the wrapper seeds them
	// here and the Navbar subtree reads them.
	import { setPlayerActions, setPlayerContext } from '@fauxfetus/ui';

	setPlayerContext(playerStore);
	setPlayerActions(actionsStore);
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
		showMark={true}
		toSearchHref={(entry: SearchIndexEntry) => `/artists/${entry.slug}`}
	/>
</Story>
