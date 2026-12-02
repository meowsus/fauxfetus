import type { Preview } from '@storybook/sveltekit';
import '../src/app.css';

import PageStack from './PageStack.svelte';

// app.css @imports @fauxfetus/ui/mothwing.css, so the workbench loads the
// exact prod cascade: core + component voices first, page grammar after.
const preview: Preview = {
	decorators: [
		// the workbench page stack: every story renders inside the shell's
		// main and inherits the prod beat — stories never space themselves
		(story) => ({
			Component: PageStack,
			props: { children: story }
		})
	],
	parameters: {
		// fullscreen: the canvas body wears the real app.css shell (no
		// storybook padding of its own) so the layout system owns spacing
		layout: 'fullscreen',
		options: {
			// pinned workbench sections first (families, then the component
			// library); every other section folds in alphabetically
			storySort: {
				method: 'alphabetical',
				order: ['Base', 'Components'],
				locales: 'en-US'
			}
		},
		controls: {
			matchers: {
				color: /(background|color)$/i,
				date: /Date$/i
			}
		},

		a11y: {
			// 'todo' - show a11y violations in the test UI only
			// 'error' - fail CI on a11y violations
			// 'off' - skip a11y checks entirely
			test: 'todo'
		}
	}
};

export default preview;
