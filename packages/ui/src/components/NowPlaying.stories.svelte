<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { defaultPlayerActions, type PlayerState } from '@fauxfetus/ui';
	import type { Track } from '@fauxfetus/data-generator';
	import { writable } from 'svelte/store';
	import NowPlaying from './NowPlaying.svelte';

	const staticBloom: Track = {
		albumName: 'Low Orbit',
		albumSlug: 'low-orbit',
		artistName: 'Bornpilot',
		artistSlug: 'bornpilot',
		audioUrl: '/audio/bornpilot/low-orbit/01-static-bloom.mp3',
		isCompilation: false,
		name: 'Static Bloom',
		number: 1,
		slug: 'static-bloom'
	};
	const phosphor: Track = {
		albumName: 'Low Orbit',
		albumSlug: 'low-orbit',
		artistName: 'Bornpilot',
		artistSlug: 'bornpilot',
		audioUrl: '/audio/bornpilot/low-orbit/02-phosphor.mp3',
		isCompilation: false,
		name: 'Phosphor',
		number: 2,
		slug: 'phosphor'
	};
	const tracks = [staticBloom, phosphor];

	// NowPlaying reads the player context; the workbench seeds the pill as
	// parked on the page's row (index 0, paused → the live row's stamp
	// reads the paused-live triangle and the lead carries aria-current).
	// The no-op actions keep the click inert.
	const actionsStore = writable(defaultPlayerActions);
	const playerStore = writable<PlayerState>({
		allTracks: [],
		currentTrackIndex: 0,
		isLoading: false,
		isPlaying: false,
		isRadio: false,
		playlist: tracks
	});

	const { Story } = defineMeta({
		component: NowPlaying,
		title: 'Components/NowPlaying'
	});
</script>

<script lang="ts">
	// Player context is lifecycle-bound (setContext): it must be provided
	// during component initialisation, so the wrapper seeds the stores here
	// — not at module scope — and the row reads them at init.
	import { setPlayerActions, setPlayerContext } from '@fauxfetus/ui';

	setPlayerContext(playerStore);
	setPlayerActions(actionsStore);
</script>

<Story name="Playing this row" asChild>
	<NowPlaying playlist={tracks} startIndex={0} track={staticBloom} />
</Story>

<Story name="Pill is on another row" asChild>
	<NowPlaying playlist={tracks} startIndex={0} track={phosphor} />
</Story>
