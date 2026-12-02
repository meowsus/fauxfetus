<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import Footer from './Footer/index.svelte';

	const { Story } = defineMeta({
		component: Footer,
		title: 'Global/Footer'
	});
</script>

<Story name="Footer links row" asChild>
	<Footer sitemapHref="/sitemap.xml" />
</Story>
