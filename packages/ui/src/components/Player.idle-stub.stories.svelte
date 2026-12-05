<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { defaultPlayerActions, type PlayerState } from '@fauxfetus/ui';
	import type { Track } from '@fauxfetus/data-generator';
	import { writable } from 'svelte/store';
	import Player from './Player/index.svelte';

	// The idle dock: the radio stub renders whenever the context holds no
	// current track — the site's most common player state. A separate file
	// because every story of svelte-csf file shares one seeded context, and
	// the live-pill file must keep its loaded playlist.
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
		component: Player,
		title: 'Global/Player/Idle dock'
	});
</script>

<script lang="ts">
	// Same lifecycle rule as the pill file: setPlayerContext*/… wrap
	// setContext and must run during component initialisation.
	import { setPlayerActions, setPlayerContext } from '@fauxfetus/ui';

	setPlayerContext(playerStore);
	setPlayerActions(actionsStore);
</script>

<Story name="Radio stub in the pill's seat" asChild>
	<!-- placement law stays app-side; the story passes a fixture closure -->
	<Player
		toHref={(track: Track) => `artists/${track.artistSlug}/${track.albumSlug}/${track.slug}`}
	/>
</Story>
