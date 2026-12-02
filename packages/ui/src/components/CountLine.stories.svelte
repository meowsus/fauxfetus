<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import CountLine from './CountLine.svelte';

	const { Story } = defineMeta({
		component: CountLine,
		title: 'Components/CountLine'
	});
</script>

<Story name="Mast stat line" asChild>
	<CountLine
		items={[
			{ count: 100, label: 'artist' },
			{ count: 241, label: 'album' },
			{ count: 1, label: 'compilation' }
		]}
	/>
</Story>

<Story name="Hero counts voice" asChild>
	<CountLine
		items={[
			{ count: 100, label: 'artist' },
			{ count: 241, label: 'album' },
			{ count: 3532, label: 'track' }
		]}
		voice="counts"
	/>
</Story>

<Story name="Stat line drops zero counts" asChild>
	<!-- Bad History Month's bi-line: the comp placement is the artist's
	    whole footprint, so the zero segments fall out (component law) -->
	<CountLine
		items={[
			{ count: 0, label: 'album' },
			{ count: 1, label: 'compilation' },
			{ count: 2, label: 'track' }
		]}
	/>
</Story>

<Story name="Stat line with trailing prose" asChild>
	<CountLine
		items={[
			{ after: 'since the relaunch', count: 27, label: 'post' },
			{ after: 'every one, nothing trimmed' }
		]}
	/>
</Story>
