<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { defaultPlayerActions, type PlayerState } from '@fauxfetus/ui';
	import type { Track } from '@fauxfetus/data-generator';
	import { writable } from 'svelte/store';
	import Player from './Player/index.svelte';

	const radioTracks: Track[] = [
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

	// The radio drawer reslices the queue to the playing row plus the next
	// one under a plain count-free 'Radio' head. A separate file because
	// every story of one svelte-csf file shares one seeded context, and the
	// other Player files keep their album/isRadio:false fixtures.
	const playerStore = writable<PlayerState>({
		allTracks: [],
		currentTrackIndex: 0,
		isLoading: false,
		isPlaying: false,
		isRadio: true,
		playlist: radioTracks
	});
	const actionsStore = writable(defaultPlayerActions);

	const { Story } = defineMeta({
		component: Player,
		title: 'Global/Player/Radio'
	});
</script>

<script lang="ts">
	// Same lifecycle rule as the other Player files: setPlayerContext*/…
	// wrap setContext and must run during component initialisation.
	import { setPlayerActions, setPlayerContext } from '@fauxfetus/ui';

	setPlayerContext(playerStore);
	setPlayerActions(actionsStore);
</script>

<Story
	name="Queue open — playing + next up"
	asChild
	play={async ({ canvasElement }) => {
		await new Promise((r) => setTimeout(r, 250));
		// the chevron exists under the loaded-playlist fixture; the click
		// is synthetic, so pointerdown dismissers stay out of the way
		canvasElement.querySelector<HTMLElement>('button.chev')?.click();
	}}
>
	<!-- placement law stays app-side; the story passes a fixture closure -->
	<Player
		toHref={(track: Track) => `artists/${track.artistSlug}/${track.albumSlug}/${track.slug}`}
	/>
</Story>
