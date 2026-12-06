<script lang="ts">
	import type { Track } from '@fauxfetus/data-generator';
	import { getPlayerActions, getPlayerContext } from '../context/player';
	import TrackRow from './TrackRow.svelte';

	// The track page's single row beneath the masthead: the page's
	// subject is what the persistent pill plays. One TrackRow, no landing
	// arrow — on this page the row is its own lead. A live row is
	// pause/resume; otherwise the load taps the release queue at this
	// track's position (isRadio:false, like every row on the site).
	interface Props {
		playlist: Track[];
		startIndex: number;
		track: Track;
	}

	let { playlist, startIndex, track }: Props = $props();

	const playerStore = getPlayerContext();
	const actionsStore = getPlayerActions();

	// Same current-row test as the release rows: audioUrl is unique per
	// track across the catalog, so it identifies the row even after the
	// pill has moved on to a different playlist (e.g. radio).
	const isCurrent = $derived(
		$playerStore.currentTrackIndex != null &&
			$playerStore.playlist[$playerStore.currentTrackIndex]?.audioUrl === track.audioUrl
	);

	function play() {
		if (isCurrent) {
			if ($playerStore.isPlaying) $actionsStore.pause();
			else $actionsStore.play();
		} else {
			$actionsStore.loadPlaylist(playlist, startIndex, { isRadio: false });
		}
	}
</script>

<ol class="now-playing">
	<TrackRow
		artistName={track.artistName}
		current={isCurrent}
		index={startIndex}
		name={track.name}
		number={track.number}
		onplay={play}
		playing={isCurrent && $playerStore.isPlaying}
	/>
</ol>

<style>
	/* the track page's single row — the page's subject is what the pill
	   plays; more air than the release lists beneath a masthead, riding
	   the page stack */
	ol.now-playing {
		--stack-gap: 2.8rem;
		list-style: none;
		padding: 0;
	}
</style>
