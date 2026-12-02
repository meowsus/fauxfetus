<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import PostKicker from './PostKicker.svelte';

	const { Story } = defineMeta({
		component: PostKicker,
		title: 'News/PostKicker'
	});
</script>

<Story name="Parent link + full date" asChild>
	<PostKicker date="2026-11-29" href="/news/" label="News" />
</Story>
