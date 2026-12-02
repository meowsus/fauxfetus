<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import Ledger from './Ledger.svelte';

	const { Story } = defineMeta({
		component: Ledger,
		title: 'Components/Ledger'
	});
</script>

<!-- One row grammar over both catalog skeletons: flat ul.music rows (the
     artist pages' release indexes, the news post's catalog mentions) and
     the grouped ol.ledger homepage grammar. Release rows lead with the
     name; artist rows front riders or the data-true new-artist tag. -->

<Story name="Flat release rows" asChild>
	<Ledger
		rows={[
			{ href: '/artists/welcome-wizard/phosphor-veil/', name: 'Phosphor Veil', trackCount: 8 },
			{
				href: '/compilations/faux-fetus-volume-one/',
				kind: 'compilation',
				name: 'Faux Fetus Volume One',
				trackCount: 12
			},
			{ href: '/artists/bornpilot/low-orbit/', name: 'Low Orbit', trackCount: 1 }
		]}
	/>
</Story>

<Story name="Artist rows: riders + the new-artist tag" asChild>
	<Ledger
		rows={[
			{
				href: '/artists/welcome-wizard/',
				name: 'Welcome Wizard',
				riders: [
					{ href: '/artists/welcome-wizard/phosphor-veil/', name: 'Phosphor Veil', trackCount: 8 },
					{ href: '/artists/welcome-wizard/low-orbit/', name: 'Low Orbit', trackCount: 1 }
				]
			},
			{ href: '/artists/j-mono/', name: 'J. Mono', tag: 'new artist' }
		]}
	/>
</Story>

<Story name="Homepage date-ledger" asChild>
	<Ledger
		groups={[
			{
				date: '2026-11-29',
				href: '/news/2026-11-29-workbench-hygiene/',
				rows: [
					{
						href: '/artists/welcome-wizard/',
						key: 'welcome-wizard/phosphor-veil',
						name: 'Welcome Wizard',
						riders: [
							{
								href: '/artists/welcome-wizard/phosphor-veil/',
								name: 'Phosphor Veil',
								trackCount: 8
							}
						]
					},
					{ href: '/artists/j-mono/', key: 'j-mono/', name: 'J. Mono', tag: 'new artist' }
				],
				slug: '2026-11-29-workbench-hygiene'
			},
			{
				date: '2026-11-14',
				href: '/news/2026-11-14-compilation/',
				rows: [
					{
						href: '/compilations/faux-fetus-volume-one/',
						kind: 'compilation',
						name: 'faux fetus volume one',
						trackCount: 19
					}
				],
				slug: '2026-11-14-compilation'
			}
		]}
	/>
</Story>
