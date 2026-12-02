<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import CountLine from './CountLine.svelte';
	import Hero from './Hero.svelte';

	const { Story } = defineMeta({
		component: Hero,
		title: 'Homepage/Hero'
	});
</script>

<Story name="Wordmark banner" asChild>
	<Hero
		eyebrow="an experimental music collective"
		tagline="A collection of experimental music you never heard of or even want to listen to made by people you don't care about."
	>
		<CountLine
			items={[
				{ count: 100, label: 'artist' },
				{ count: 241, label: 'album' },
				{ count: 3532, label: 'track' }
			]}
			voice="counts"
		/>
	</Hero>
</Story>
