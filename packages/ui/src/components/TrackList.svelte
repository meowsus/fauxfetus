<script lang="ts">
	import type { Track } from '@fauxfetus/data-generator';
	import { getPlayerActions, getPlayerContext } from '../context/player';
	import TrackRow from './TrackRow.svelte';

	// The release tracklist: numbered TrackRow rows with the placement
	// href per row (compilation rows carry a visible guest-artist rider).
	// The wrapper owns the player binding; the rows are dumb.
	interface Props {
		tracks: Track[];
		/** Placement law is app-side: resolved href for the row's detail link. */
		toHref: (track: Track) => string;
	}

	let { toHref, tracks }: Props = $props();

	const playerStore = getPlayerContext();
	const actionsStore = getPlayerActions();

	// Which row the persistent pill is currently on, if any. audioUrl is
	// unique per track across the catalog, so it identifies rows even
	// after the player has moved on to a different playlist (e.g. radio).
	const currentAudioUrl = $derived(
		$playerStore.currentTrackIndex == null
			? undefined
			: $playerStore.playlist[$playerStore.currentTrackIndex]?.audioUrl
	);

	// Row invocation: a live row is pause/resume (its stamp reads pause
	// bars); an off row loads the release queue at this row's position
	// (isRadio:false — an explicit pick ends radio auto-continue).
	function playTrack(track: Track, index: number) {
		if (track.audioUrl === currentAudioUrl) {
			if ($playerStore.isPlaying) $actionsStore.pause();
			else $actionsStore.play();
		} else {
			$actionsStore.loadPlaylist(tracks, index, { isRadio: false });
		}
	}
</script>

<ol class="tracks">
	{#each tracks as track, index (track.audioUrl)}
		<TrackRow
			artistName={track.artistName}
			by={track.isCompilation ? track.artistName : undefined}
			current={track.audioUrl === currentAudioUrl}
			href={toHref(track)}
			{index}
			name={track.name}
			number={track.number}
			onplay={() => {
				playTrack(track, index);
			}}
			playing={track.audioUrl === currentAudioUrl && $playerStore.isPlaying}
		/>
	{/each}
</ol>

<style>
	/* numbered tracklist: hairline rows, serif titles, honest numbers;
	   it follows the masthead directly, so its beat rides the page stack */
	ol.tracks {
		--stack-gap: var(--beat-list);
		list-style: none;
		padding: 0;
	}
</style>
