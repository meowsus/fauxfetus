<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import MetadataTable from './MetadataTable.svelte';
	import type { PrunedMetadata } from '@fauxfetus/data-generator';

	const metadata: PrunedMetadata = {
		common: {
			album: 'Low Orbit',
			artist: 'Bornpilot',
			disk: { no: null, of: null },
			title: 'Static Bloom',
			track: { no: 3, of: 9 }
		},
		format: {
			bitrate: 231000,
			codec: 'MP3',
			codecProfile: undefined,
			container: 'MPEG',
			duration: 246.3,
			lossless: false,
			numberOfChannels: 2,
			sampleRate: 44100
		},
		native: {
			APEv2: [
				{ id: 'CATALOG', value: 'FF-042' },
				{ id: 'PUBLISHER', value: 'Faux Fetus' }
			]
		}
	};

	const { Story } = defineMeta({
		component: MetadataTable,
		title: 'Components/MetadataTable'
	});
</script>

<Story name="Full metadata, catalog links" asChild>
	<MetadataTable
		links={{ album: 'artists/bornpilot/low-orbit', artist: 'artists/bornpilot' }}
		{metadata}
		trackLabel="3 of 9"
	/>
</Story>

<Story name="Embedded tag numbering" asChild>
	<MetadataTable {metadata} />
</Story>

<Story name="No metadata" asChild>
	<MetadataTable metadata={undefined} />
</Story>
