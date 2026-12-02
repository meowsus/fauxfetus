import type { StorybookConfig } from '@storybook/sveltekit';

// The canonical component workbench: stories live beside the components in
// packages/ui. This repo is a SvelteKit project, and the plain
// @storybook/svelte-vite framework refuses kit projects by design
// (SvelteViteWithSvelteKitError: it detects the kit vite plugins this
// project's own config loads) — so the kit framework stays for the
// project's vite setup. The ui package itself is kit-free by law:
// hrefs arrive via props/closures, nothing imports $app. staticDirs
// serves /fonts (Mothwing type), /audio and /data fixtures.
const config: StorybookConfig = {
	stories: ['../packages/ui/**/*.stories.@(js|ts|svelte)'],
	// re-add '../packages/ui/**/*.mdx' when the first MDX docs story lands
	addons: ['@storybook/addon-svelte-csf', '@storybook/addon-a11y', '@storybook/addon-docs'],
	framework: {
		name: '@storybook/sveltekit',
		options: {}
	},
	staticDirs: ['../static']
};
export default config;
