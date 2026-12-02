<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import SkipLink from './SkipLink.svelte';

	const { Story } = defineMeta({
		component: SkipLink,
		title: 'Global/SkipLink'
	});
</script>

<Story name="Hidden until focus" asChild>
	<SkipLink />
</Story>
