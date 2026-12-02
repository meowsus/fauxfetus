<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import Breadcrumb from './Breadcrumb.svelte';

	const { Story } = defineMeta({
		component: Breadcrumb,
		title: 'Components/Breadcrumb'
	});
</script>

<Story name="Artist album trail" asChild>
	<Breadcrumb
		items={[
			{ href: '/', name: 'Home' },
			{ href: '/artists', name: 'Artists' },
			{ href: 'artists/bornpilot', name: 'Bornpilot' },
			{ href: 'artists/bornpilot/low-orbit', name: 'Low Orbit' },
			{ name: 'Static Bloom' }
		]}
	/>
</Story>

<Story name="Comp release trail" asChild>
	<Breadcrumb
		items={[
			{ href: '/', name: 'Home' },
			{ href: '/compilations', name: 'Compilations' },
			{ name: 'Faux Fetus Volume One' }
		]}
	/>
</Story>
