<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { defaultPlayerActions, type PlayerState } from '@fauxfetus/ui';
	import type { Track } from '@fauxfetus/data-generator';
	import { writable } from 'svelte/store';
	import Player from './Player/index.svelte';

	const tracks: Track[] = [
		{
			albumName: 'Low Orbit',
			albumSlug: 'low-orbit',
			artistName: 'Bornpilot',
			artistSlug: 'bornpilot',
			audioUrl: 'bornpilot/low-orbit/01-static-bloom.mp3',
			isCompilation: false,
			name: 'Static Bloom',
			number: 1,
			slug: 'static-bloom'
		},
		{
			albumName: 'Low Orbit',
			albumSlug: 'low-orbit',
			artistName: 'Bornpilot',
			artistSlug: 'bornpilot',
			audioUrl: 'bornpilot/low-orbit/02-phosphor.mp3',
			isCompilation: false,
			name: 'Phosphor',
			number: 2,
			slug: 'phosphor'
		},
		{
			albumName: 'Phosphor Veil',
			albumSlug: 'phosphor-veil',
			artistName: 'Welcome Wizard',
			artistSlug: 'welcome-wizard',
			audioUrl: 'welcome-wizard/phosphor-veil/03-veil.mp3',
			isCompilation: false,
			name: 'Veil',
			number: null,
			slug: 'veil'
		}
	];

	// The Player reads the context stores and binds real Gapless5 actions
	// on mount; the workbench seeds a playlist and keeps the default no-op
	// actions so pressing the glyphs never starts audio uninvited.
	const playerStore = writable<PlayerState>({
		allTracks: [],
		currentTrackIndex: 0,
		isLoading: false,
		isPlaying: false,
		isRadio: false,
		playlist: tracks
	});
	const actionsStore = writable(defaultPlayerActions);

	const { Story } = defineMeta({
		component: Player,
		title: 'Global/Player'
	});
</script>

<script lang="ts">
	// Player context is lifecycle-bound (setContext): it must be provided
	// during component initialisation, so the wrapper seeds the stores here
	// — not at module scope — and every story in this file inherits them.
	import { setPlayerActions, setPlayerContext } from '@fauxfetus/ui';

	setPlayerContext(playerStore);
	setPlayerActions(actionsStore);
</script>

<Story name="Docked pill with a loaded playlist" asChild>
	<!-- placement law stays app-side; the story passes a fixture closure -->
	<Player
		toHref={(track: Track) => `artists/${track.artistSlug}/${track.albumSlug}/${track.slug}`}
	/>
</Story>

<Story
	name="Queue open — album mode"
	asChild
	play={async ({ canvasElement }) => {
		await new Promise((r) => setTimeout(r, 250));
		// the chevron exists only under the loaded-playlist fixture; the click
		// is synthetic, so pointerdown dismissers stay out of the way
		canvasElement.querySelector<HTMLElement>('button.chev')?.click();
	}}
>
	<Player
		toHref={(track: Track) => `artists/${track.artistSlug}/${track.albumSlug}/${track.slug}`}
	/>
</Story>
