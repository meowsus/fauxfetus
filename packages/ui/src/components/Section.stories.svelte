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

<Story name="Header rider (aside link)" asChild>
	<Section class="news" label="News">
		{#snippet aside()}
			<a class="cap dim" href="/news/">all news →</a>
		{/snippet}
		<p>NewsTeaser rides here — the index link rides the header's right edge.</p>
	</Section>
</Story>
