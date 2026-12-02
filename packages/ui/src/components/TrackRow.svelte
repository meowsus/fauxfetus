<script lang="ts">
	import { formatTrackNumber } from '../helpers/format';

	// One numbered track row, shared by the release tracklists and the
	// track page's single row. The lead mirrors the row's placement — a
	// detail link when the wrapper hands one over, an inert span on the
	// track page (where the row IS the page's own lead). The right-edge
	// caps stamp is the invocation: its slot reads 'playing' on the row
	// the persistent pill is on, and otherwise taps in the wrapper's
	// playlist at this row's position (isRadio:false — an explicit pick
	// ends radio auto-continue, matching everything else on the site).
	interface Props {
		/** Playing state: the row the persistent pill is on. */
		current: boolean;
		/** Visible guest-artist rider on compilation rows only. */
		by?: string | undefined;
		/** Detail link; the track page's lone row carries none. */
		href?: string | undefined;
		index: number;
		/** Aria credit (the row's own artist); the visible rider when `by`. */
		artistName: string;
		name: string;
		number: number | null;
		onplay: () => void;
	}

	let { artistName, by, current, href, index, name, number, onplay }: Props = $props();

	const label = $derived(formatTrackNumber(number, index));
</script>

{#snippet lead()}
	<span class="no tnum dim">{label}</span>
	<span class="trname">{name}</span>
	{#if by}
		<span class="by">{by}</span>
	{/if}
{/snippet}

<li>
	{#if href}
		<a {href}>{@render lead()}</a>
	{:else}
		<span>{@render lead()}</span>
	{/if}
	<button class="cap dim" aria-label="Play {name} by {artistName}" onclick={onplay} type="button">
		{current ? 'playing' : 'play'}
	</button>
</li>

<style>
	/* one numbered row: hairline, serif title, right-edge caps stamp. The
	   row the pill is on reads 'playing' in the stamp slot — that text is
	   the state signal; colors stay the uniform clickable grammar. */
	li {
		border-top: 1px solid var(--hair);
		display: flex;
		align-items: baseline;
	}

	li:last-child {
		border-bottom: 1px solid var(--hair);
	}

	a,
	li > span {
		flex: 1;
		display: flex;
		align-items: baseline;
		gap: 1.1rem;
		padding-block: 1.05rem;
	}

	.no {
		font-size: 0.72rem;
		letter-spacing: 0.08em;
		min-width: 1.9rem;
	}

	.trname {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1.3rem;
		line-height: 1.3;
	}

	/* the row lead is a plain clickable thing: violet at rest, brighter
	   violet on hover, riding the global grammar — no per-row colors */

	/* guest artist on compilation tracks rides along, dim */
	.by {
		color: var(--dim);
		font-size: 0.85rem;
	}

	/* the playing row: its caps slot reads 'playing' — the state signal is
	   the text; colors stay the uniform clickable grammar */

	/* row invocation: a caps play stamp rides each row's right edge */
	button {
		align-self: stretch;
		display: grid;
		place-items: center;
		padding-inline: 0.5rem;
	}

	@media (min-width: 64em) {
		.trname {
			font-size: 1.45rem;
		}

		a,
		li > span {
			padding-block: 1.2rem;
		}
	}
</style>
