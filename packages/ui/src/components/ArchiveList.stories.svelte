<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import ArchiveList from './ArchiveList.svelte';

	const { Story } = defineMeta({
		component: ArchiveList,
		title: 'Components/ArchiveList'
	});
</script>

<Story name="Artists bins incl. The-strip and # bucket" asChild>
	<ArchiveList
		anchorPrefix="artists"
		items={[
			{ albumCount: 2, name: '1-800-Ghosts', slug: '1-800-ghosts' },
			{ albumCount: 4, name: 'Bornpilot', slug: 'bornpilot' },
			{ albumCount: 2, name: 'The Barco Project', slug: 'the-barco-project' },
			{ albumCount: 1, name: 'Welcome Wizard', slug: 'welcome-wizard' }
		]}
		toHref={(artist: { name: string; slug: string }) => `/artists/${artist.slug}`}
	/>
</Story>

<Story name="Release bins with acid kind markers" asChild>
	<ArchiveList
		anchorPrefix="compilations"
		items={[
			{
				kind: 'compilation',
				name: 'faux fetus volume one',
				slug: 'faux-fetus-volume-one',
				trackCount: 19
			},
			{
				kind: 'split',
				name: 'The Cold Lamper / J. Mono Split',
				slug: 'cold-lamper-j-mono',
				trackCount: 6
			},
			{ kind: 'compilation', name: 'Signal Garden', slug: 'signal-garden', trackCount: 12 },
			{ kind: 'split', name: '42 / Welcome Wizard Split', slug: '42-welcome-wizard', trackCount: 8 }
		]}
		toHref={(release: { name: string; slug: string }) => `/compilations/${release.slug}`}
	/>
</Story>
