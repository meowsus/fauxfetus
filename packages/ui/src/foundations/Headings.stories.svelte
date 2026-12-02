<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import CountLine from '../components/CountLine.svelte';
	import Hero from '../components/Hero.svelte';
	import Masthead from '../components/Masthead.svelte';
	import NewsTeaser from '../components/NewsTeaser.svelte';
	import Section from '../components/Section.svelte';

	// The heading-grammar sheet. No generic Heading component exists on
	// purpose: heading treatments are owned where they're used — word
	// mark & page titles (Hero/Masthead h1), section boundaries (Section
	// h2, lbl + cap voices), teaser headlines (NewsTeaser h3) — so the
	// honest reference composes the canonical components instead of
	// faking typography nobody ships.
	const { Story } = defineMeta({
		title: 'Base/Headings'
	});
</script>

<Story name="Page masthead (h1)" asChild>
	<Masthead title="Artists">
		<CountLine
			items={[
				{ count: 100, label: 'artist' },
				{ count: 186, label: 'album' }
			]}
		/>
	</Masthead>
</Story>

<Story name="Brand wordmark (h1)" asChild>
	<Hero
		eyebrow="Independent noise and pop, 1996–"
		tagline="Every release, every track, every zip — the whole label in one place."
	/>
</Story>

<Story name="Section — label voice (h2)" asChild>
	<Section label="Albums" variant="tight">
		<p class="note">The ledger begins below.</p>
	</Section>
</Story>

<Story name="Section — caps voice (h2)" asChild>
	<Section after label="Related artists" variant="tight" voice="cap">
		<p class="note">Same-era projects ride here.</p>
	</Section>
</Story>

<Story name="Teaser headline (h3)" asChild>
	<NewsTeaser
		posts={[
			{
				date: '2026-11-29',
				excerpt: 'The navbar now counts what it points at: artists, compilations, news.',
				slug: '2026-11-29-storybook-hygiene',
				title: 'Workbench hygiene and nav counts'
			}
		]}
		toHref={(entry: { date: string; excerpt: string; slug: string; title: string }) =>
			`/news/${entry.slug}`}
	/>
</Story>
