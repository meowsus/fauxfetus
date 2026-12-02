<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { defaultPlayerActions, type PlayerState } from '@fauxfetus/ui';
	import type { Track } from '@fauxfetus/data-generator';
	import { writable } from 'svelte/store';
	import TrackList from './TrackList.svelte';

	const tracks: Track[] = [
		{
			albumName: 'Low Orbit',
			albumSlug: 'low-orbit',
			artistName: 'Bornpilot',
			artistSlug: 'bornpilot',
			audioUrl: '/audio/_COMPS/faux-fetus-volume-one/01-static-bloom.mp3',
			isCompilation: true,
			name: 'Static Bloom',
			number: 1,
			slug: 'static-bloom'
		},
		{
			albumName: 'Low Orbit',
			albumSlug: 'low-orbit',
			artistName: 'Bornpilot',
			artistSlug: 'bornpilot',
			audioUrl: '/audio/_COMPS/faux-fetus-volume-one/02-phosphor.mp3',
			isCompilation: true,
			name: 'Phosphor',
			number: 2,
			slug: 'phosphor'
		},
		{
			albumName: 'Phosphor Veil',
			albumSlug: 'phosphor-veil',
			artistName: 'Welcome Wizard',
			artistSlug: 'welcome-wizard',
			audioUrl: '/audio/welcome-wizard/phosphor-veil/03-static-bloom.mp3',
			isCompilation: false,
			name: 'Static Bloom',
			number: null,
			slug: 'static-bloom-welcome-wizard'
		}
	];

	// TrackList reads the player context; the workbench root supplies a
	// no-op state (currentTrackIndex null → every row shows its 'play' stamp).
	const actionsStore = writable(defaultPlayerActions);
	const playerStore = writable<PlayerState>({
		allTracks: [],
		currentTrackIndex: null,
		isLoading: false,
		isPlaying: false,
		isRadio: false,
		playlist: []
	});

	const { Story } = defineMeta({
		component: TrackList,
		title: 'Components/TrackList'
	});

	// Fixture placement law mirrors the real builders: comp rows point at
	// /compilations/<comp>/<track>, own-album rows at /artists/….
	const toHref = (track: Track) =>
		track.isCompilation
			? `/compilations/${track.albumSlug}/${track.slug}`
			: `/artists/${track.artistSlug}/${track.albumSlug}/${track.slug}`;
</script>

<script lang="ts">
	// Player context is lifecycle-bound (setContext): it must be provided
	// during component initialisation, so the wrapper seeds the stores here
	// — not at module scope — and the TrackList rows read them at init.
	import { setPlayerActions, setPlayerContext } from '@fauxfetus/ui';

	setPlayerContext(playerStore);
	setPlayerActions(actionsStore);
</script>

<Story name="Playlist with guest credits" asChild>
	<TrackList {toHref} {tracks} />
</Story>
