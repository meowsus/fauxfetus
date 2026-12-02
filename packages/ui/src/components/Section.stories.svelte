<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import Ledger from './Ledger.svelte';
	import Section from './Section.svelte';

	const { Story } = defineMeta({
		component: Section,
		title: 'Components/Section'
	});
</script>

<Story name="Ledger label voice" asChild>
	<Section label="Recently added">
		<Ledger groups={[]} />
	</Section>
</Story>

<Story name="Metadata voice (side-note ledgers)" asChild>
	<Section after label="Related artists" variant="tight" voice="cap">
		<p>RelatedArtistList rides here.</p>
	</Section>
</Story>
