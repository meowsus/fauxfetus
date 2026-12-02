<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import DownloadLink from './DownloadLink.svelte';

	const { Story } = defineMeta({
		component: DownloadLink,
		title: 'Components/DownloadLink'
	});
</script>

<Story name="Release zip" asChild>
	<DownloadLink href="/dl/bornpilot/low-orbit/" kind="zip" />
</Story>

<Story name="Track mp3" asChild>
	<DownloadLink
		filename="01-static-bloom.mp3"
		href="/audio/bornpilot/low-orbit/01-static-bloom.mp3"
		kind="mp3"
	/>
</Story>
