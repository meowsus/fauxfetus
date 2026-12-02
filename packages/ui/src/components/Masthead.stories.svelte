<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import CountLine from './CountLine.svelte';
	import Masthead from './Masthead.svelte';

	const { Story } = defineMeta({
		component: Masthead,
		title: 'Components/Masthead'
	});
</script>

<Story name="Index masthead with count line" asChild>
	<Masthead title="compilations">
		<CountLine
			items={[
				{ count: 10, label: 'release' },
				{ count: 352, label: 'track' }
			]}
		/>
	</Masthead>
</Story>

<Story name="Compact (error rhythm)" asChild>
	<Masthead compact title="404" />
</Story>
