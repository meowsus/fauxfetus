<script lang="ts">
	import type { SearchIndexEntry } from '@fauxfetus/data-generator';
	import { getPlayerActions, getPlayerContext } from '../../context/player';
	import Search from '../Search.svelte';
	import { startRadio } from '../../helpers/radio';

	// Presentational header: kit state (route, counts) and URL law stay
	// app-side — the layout resolves the mark, nav items and the search
	// entry closure and passes them down.
	interface Props {
		/** The resolved home href. The mark always shows now — the wordmark
		   on the homepage and this blob sit side by side without competing. */
		markHref: string;
		/** Base-bridged mark artwork. */
		markSrc: string;
		/** Caps nav items; counts are pre-rendered into the labels. */
		items: { href: string; label: string }[];
		/** Search result links: the app's placement-law closure. */
		toSearchHref: (entry: SearchIndexEntry) => string;
	}

	let { items, markHref, markSrc, toSearchHref }: Props = $props();

	const playerStore = getPlayerContext();
	const playerActionsStore = getPlayerActions();

	function handleRadioStart(): void {
		void startRadio(playerStore, $playerActionsStore);
	}
</script>

<header>
	<a class="mark" aria-label="Faux Fetus home" href={markHref}>
		<img alt="" decoding="async" height="300" src={markSrc} width="350" />
	</a>
	<nav aria-label="Main">
		<ul>
			{#each items as item (item.href)}
				<li><a href={item.href}>{item.label}</a></li>
			{/each}
			<li><button onclick={handleRadioStart} type="button">Radio</button></li>
		</ul>
	</nav>
	<Search {toSearchHref} />
</header>

<style>
	/* ── header — the mark lives here (direct child), caps stay the nav's
	   voice. Grid: mark column | nav row, search row below (full-width on
	   phone, quiet underline field at ≥64em — see Search's own styles). ── */
	header {
		padding-top: 1.1rem;
		display: grid;
		grid-template-columns: 2rem minmax(0, 1fr);
		grid-template-rows: minmax(2.25rem, auto) auto;
		column-gap: 1.1rem;
	}

	.mark {
		display: block;
		position: relative;
		grid-column: 1;
		grid-row: 1;
		align-self: stretch;
	}

	/* mark.svg: white blob, lettering knocked out against the page bg;
	   always visible, plain white (the homepage keeps its dimmed wordmark
	   below — the blob is the one white accent in the top band) */
	.mark img {
		position: absolute;
		inset: 0;
		height: 100%;
		width: 100%;
		object-fit: contain;
		object-position: left center;
	}

	nav[aria-label='Main'] {
		grid-column: 2;
		grid-row: 1;
		display: flex;
		align-items: center;
		justify-content: flex-end;
	}

	nav ul {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1rem;
		padding: 0;
		margin: 0;
		justify-content: flex-end;
	}

	/* caps are the nav's voice (repetition is the point); 0.55em vertical
	   padding makes the whole header an honest touch target; color rides
	   mothwing's uniform clickable grammar (violet rest, brighter hover) */
	nav[aria-label='Main'] a,
	nav[aria-label='Main'] button {
		font-size: 0.7rem;
		font-weight: 500;
		letter-spacing: 0.26em;
		text-transform: uppercase;
		display: inline-block;
		padding: 0.55em 0;
	}

	/* re-declared in-voice: the (0,1,2)-tier rest rule outranks the global
	   button:hover */
	nav[aria-label='Main'] a:hover,
	nav[aria-label='Main'] button:hover {
		color: var(--violet-hi);
	}

	@media (min-width: 48em) {
		nav[aria-label='Main'] {
			gap: 2rem;
		}

		nav ul {
			gap: 0.4rem 1.3rem;
		}
	}

	@media (min-width: 64em) {
		/* masthead: mark column = nav row + search row exactly; fixed track
		   heights keep the header at its original size */
		header {
			grid-template-columns: 4.75rem minmax(0, 1fr);
			grid-template-rows: 2.25rem 3rem;
			column-gap: 2rem;
		}

		.mark {
			grid-row: 1 / span 2;
		}

		nav[aria-label='Main'] {
			grid-row: 1;
		}
	}
</style>
