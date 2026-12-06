<script lang="ts">
	import { formatTrackNumber } from '../helpers/format';

	// One numbered track row, shared by the release tracklists and the
	// track page's single row. Anatomy: an iconic invocation stamp at the
	// left edge — a thin violet ring holding the violet ▶, filled solid
	// while the pill is on the row — plus the
	// honest number tucked tight beside the title, and the title-spanning
	// body as the row's play trigger — the right-edge arrow is the only
	// way out, linking the track's landing page (absent on the track
	// page, where the row IS the page's own lead). Play routing (live
	// rows toggle, off rows tap in at position) lives in the wrapper; the
	// rows are dumb.
	interface Props {
		/** Playing state: the row the persistent pill is on. */
		current: boolean;
		/** Bars stamp vs triangle: current AND the engine is playing. */
		playing?: boolean | undefined;
		/** Visible guest-artist rider on compilation rows only. */
		by?: string | undefined;
		/** Landing-page link; the track page's lone row carries none. */
		href?: string | undefined;
		index: number;
		/** Aria credit (the row's own artist); the visible rider when `by`. */
		artistName: string;
		name: string;
		number: number | null;
		onplay: () => void;
	}

	let { artistName, by, current, href, index, name, number, onplay, playing }: Props = $props();

	const label = $derived(formatTrackNumber(number, index));
	const live = $derived(current && !!playing);
</script>

<li>
	<button
		aria-label={live ? `Pause ${name} by ${artistName}` : `Play ${name} by ${artistName}`}
		class="stamp"
		class:live={current}
		onclick={onplay}
		type="button"
	>
		{#if live}
			<svg aria-hidden="true" fill="currentColor" height="14" viewBox="0 0 24 24" width="14">
				<path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z" />
			</svg>
		{:else}
			<svg aria-hidden="true" fill="currentColor" height="14" viewBox="0 0 24 24" width="14">
				<path d="M8 5.4v13.2L19.5 12z" />
			</svg>
		{/if}
	</button>
	<button aria-current={current ? 'true' : undefined} class="lead" onclick={onplay} type="button">
		<span class="no tnum">{label}</span>
		<span class="trname">{name}</span>
		{#if by}
			<span class="by">{by}</span>
		{/if}
	</button>
	{#if href}
		<a {href} aria-label="Track page for {name} by {artistName}" class="to">
			<svg
				aria-hidden="true"
				fill="none"
				height="14"
				stroke="currentColor"
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="1.8"
				viewBox="0 0 24 24"
				width="14"
			>
				<path d="M5 12h13M12 6l6 6-6 6" />
			</svg>
		</a>
	{/if}
</li>

<style>
	/* one numbered row: hairline, serif title. The row the pill is on
	   holds its stamp filled violet — pause bars while the engine plays,
	   aria-current on the lead — brightening violet-hi under the pointer
	   like every row; off rows rest as a thin ring. */
	li {
		border-top: 1px solid var(--hair);
		display: flex;
		align-items: stretch;
	}

	li:last-child {
		border-bottom: 1px solid var(--hair);
	}

	/* invocation stamp: a thin violet ring at rest — the affordance
	   without the fill weight — drawn by an inset pseudo so the 44px
	   hit box stays full. Filling states (hover, the pill's row) fill
	   the same circle and flip the glyph to bg; the svg paints in the
	   positioned layer too so the fill never covers it */
	.stamp {
		flex: none;
		align-self: center;
		width: 44px;
		height: 44px;
		position: relative;
		display: grid;
		place-items: center;
		color: var(--violet);
		transition: color 0.18s ease;
	}

	.stamp::before {
		content: '';
		position: absolute;
		inset: 5px;
		border-radius: 50%;
		border: 1.5px solid var(--violet);
		background: transparent;
		transition:
			background-color 0.18s ease,
			border-color 0.18s ease;
	}

	.stamp svg {
		position: relative;
	}

	.stamp:hover {
		color: var(--bg);
	}

	.stamp:hover::before {
		background: var(--violet-hi);
		border-color: var(--violet-hi);
	}

	/* the live disc persists between hovers: solid violet; the same
	   pointer brighten applies on hover */
	.stamp.live,
	.stamp.live:hover {
		color: var(--bg);
	}

	.stamp.live::before {
		background: var(--violet);
		border-color: var(--violet);
	}

	.stamp.live:hover::before {
		background: var(--violet-hi);
		border-color: var(--violet-hi);
	}

	/* the body trigger — the row's clickable majority. The number is a
	   tight label beside the title, not a spaced column */
	.lead {
		flex: 1;
		display: flex;
		align-items: baseline;
		gap: 0.45rem;
		padding-block: 1.05rem;
		text-align: left;
	}

	.trname,
	.no {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1.3rem;
		line-height: 1.3;
	}

	/* the honest number rides in the title's own voice, white */
	.no {
		color: var(--ink);
	}

	/* guest artist on compilation tracks rides along, dim */
	.by {
		color: var(--dim);
		font-size: 0.85rem;
	}

	/* the landing-page arrow rides the right edge, same hit-box grammar */
	.to {
		flex: none;
		width: 44px;
		display: grid;
		place-items: center;
	}

	@media (min-width: 64em) {
		.trname,
		.no {
			font-size: 1.45rem;
		}

		.lead {
			padding-block: 1.2rem;
		}
	}
</style>
