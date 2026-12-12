<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import PlayerDiagButton from './PlayerDiagButton.svelte';

	// One renderable state by design: the idle 'log' label. The
	// 'copied'/'failed' labels are transient click feedback (they flip for
	// 1.6s and self-clear), not mount-time states — there is no prop that
	// pins them, and the button owns that state by contract.
	const { Story } = defineMeta({
		component: PlayerDiagButton,
		title: 'Global/PlayerDiagButton'
	});
</script>

<Story name="Queue-head log button" asChild>
	<PlayerDiagButton />
</Story>
