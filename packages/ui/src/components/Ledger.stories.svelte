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
     name; artist rows front riders or the data-true new-artist tag.
     Track-count facts ride only the artist detail pages — every other
     ledger renders name-only. -->

<Story name="Flat rows: artist release index (counts)" asChild>
	<Ledger
		rows={[
			{ href: '/artists/welcome-wizard/phosphor-veil/', name: 'Phosphor Veil', trackCount: 8 },
			{
				href: '/compilations/faux-fetus-volume-one/',
				kind: 'compilation',
				name: 'Faux Fetus Volume One',
				trackCount: 2
			},
			{ href: '/artists/bornpilot/low-orbit/', name: 'Low Orbit', trackCount: 1 }
		]}
	/>
</Story>

<Story name="Flat rows: news mentions (name-only)" asChild>
	<Ledger
		rows={[
			{ href: '/artists/welcome-wizard/phosphor-veil/', name: 'Phosphor Veil' },
			{
				href: '/compilations/faux-fetus-volume-one/',
				kind: 'compilation',
				name: 'Faux Fetus Volume One'
			},
			{ href: '/artists/bornpilot/low-orbit/', name: 'Low Orbit' }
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
					{ href: '/artists/welcome-wizard/phosphor-veil/', name: 'Phosphor Veil' },
					{ href: '/artists/welcome-wizard/low-orbit/', name: 'Low Orbit' }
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
				rows: [
					{
						href: '/artists/welcome-wizard/',
						key: 'welcome-wizard/',
						name: 'Welcome Wizard',
						riders: [
							{ href: '/artists/welcome-wizard/phosphor-veil/', name: 'Phosphor Veil' },
							{ href: '/artists/welcome-wizard/gate-thresher/', name: 'Gate Thresher' },
							{ href: '/artists/welcome-wizard/low-orbit-hymns/', name: 'Low Orbit Hymns' }
						]
					},
					{ href: '/artists/j-mono/', key: 'j-mono/', name: 'J. Mono', tag: 'new artist' }
				],
				slug: '2026-11-29-workbench-hygiene'
			},
			{
				date: '2026-11-14',
				rows: [
					{
						href: '/compilations/faux-fetus-volume-one/',
						kind: 'compilation',
						name: 'faux fetus volume one'
					}
				],
				slug: '2026-11-14-compilation'
			}
		]}
	/>
</Story>
