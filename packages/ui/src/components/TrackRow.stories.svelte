<script lang="ts" module>
	// TrackRow is dumb by contract: wrappers own the player binding and
	// the placement law, so unlike the TrackList / NowPlaying stories
	// these rows need no context seeding. Those stories cover the live
	// playlist interactions; these cover the row's own render states.
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import TrackRow from './TrackRow.svelte';

	const { Story } = defineMeta({
		component: TrackRow,
		title: 'Components/TrackRow'
	});
</script>

<Story name="Release row with guest credit" asChild>
	<TrackRow
		artistName="Bornpilot"
		by="Bornpilot"
		current={false}
		href="/compilations/faux-fetus-volume-one/01-static-bloom"
		index={0}
		name="Static Bloom"
		number={1}
		onplay={() => undefined}
	/>
</Story>

<Story name="Track-page row, playing without a link" asChild>
	<TrackRow
		artistName="Bornpilot"
		current
		index={1}
		name="Static Bloom"
		number={2}
		onplay={() => undefined}
	/>
</Story>
