<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import RelatedArtistList from './RelatedArtistList.svelte';

	const { Story } = defineMeta({
		component: RelatedArtistList,
		title: 'Components/RelatedArtistList'
	});
</script>

<Story name="Three related artists" asChild>
	<RelatedArtistList
		artists={[
			{ name: 'Bornpilot', slug: 'bornpilot' },
			{ name: 'Signal Static', slug: 'signal-static' },
			{ name: 'Welcome Wizard', slug: 'welcome-wizard' }
		]}
		toHref={(artist: { name: string; slug: string }) => `/artists/${artist.slug}`}
	/>
</Story>
