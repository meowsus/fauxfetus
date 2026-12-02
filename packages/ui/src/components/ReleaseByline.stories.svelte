<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import DownloadLink from './DownloadLink.svelte';
	import ReleaseByline from './ReleaseByline.svelte';

	const { Story } = defineMeta({
		component: ReleaseByline,
		title: 'Components/ReleaseByline'
	});
</script>

<Story name="Own album" asChild>
	<ReleaseByline
		artists={[{ name: 'Bornpilot', slug: 'bornpilot' }]}
		kind="own"
		toArtistHref={(artist: { name: string; slug: string }) => `/artists/${artist.slug}`}
	>
		<DownloadLink href="/dl/bornpilot/low-orbit/" kind="zip" />
	</ReleaseByline>
</Story>

<Story name="Split roll call" asChild>
	<ReleaseByline
		artists={[
			{ name: 'The Cold Lamper', slug: 'the-cold-lamper' },
			{ name: 'J. Mono', slug: 'j-mono' },
			{ name: 'Welcome Wizard', slug: 'welcome-wizard' }
		]}
		kind="split"
		toArtistHref={(artist: { name: string; slug: string }) => `/artists/${artist.slug}`}
	>
		<DownloadLink href="/dl/the-cold-lamper--j-mono-split/" kind="zip" />
	</ReleaseByline>
</Story>

<Story name="Compilation head count" asChild>
	<ReleaseByline
		artists={[
			{ name: 'Static Bloom', slug: 'static-bloom' },
			{ name: 'Phosphor', slug: 'phosphor' }
		]}
		kind="compilation"
		toArtistHref={(artist: { name: string; slug: string }) => `/artists/${artist.slug}`}
	/>
</Story>
