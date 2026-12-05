<script lang="ts">
	import type { CompilationKind } from '@fauxfetus/data-generator';
	import { groupByLetter, letterAnchor } from '../helpers/letters';

	// The A–Z archive for either catalog index: the same letter-bin
	// grammar both archives render, with the row's trailing fact riding as
	// data. One waypoint anchor namespace per placement ('artists' /
	// 'compilations'); hrefs are resolved app-side.
	/** One archive row: the href is resolved app-side. Artist rows carry
	 *  their page's item count — own albums + comp/split placements, the
	 *  entries the artist detail page displays (shown only above one: a
	 *  multi-record artist is the archive's signal). First-class release
	 *  rows carry the acid kind marker — track counts live on the artist
	 *  detail pages, never here; artist-row figures are bare. */
	type ArchiveItem =
		| { itemCount: number; name: string; slug: string }
		| { kind: CompilationKind; name: string; slug: string };

	interface Props {
		/** Letter-waypoint anchor prefix: 'artists' → #artists-b. */
		anchorPrefix: string;
		items: ArchiveItem[];
		/** Placement law is app-side: resolved archive href per row. */
		toHref: (item: ArchiveItem) => string;
	}

	let { anchorPrefix, items, toHref }: Props = $props();

	const groups = $derived(groupByLetter(items, (item) => item.name));
</script>

<ol class="letters">
	{#each groups as [letter, group] (letter)}
		<li>
			<h2 class="cap dim tnum" id={letterAnchor(anchorPrefix, letter)}>{letter}</h2>
			<ul class="names">
				{#each group as item (item.slug)}
					<li>
						<a href={toHref(item)}>{item.name}</a>
						{#if 'kind' in item}
							<span class="kind">{item.kind}</span>
						{:else if item.itemCount > 1}
							<span class="count">{item.itemCount}</span>
						{/if}
					</li>
				{/each}
			</ul>
		</li>
	{/each}
</ol>

<style>
	/* the letter-bin archive skeleton: hairline bins, serif names, dim
	   caps waypoints. The incoming beat rides the page stack (this list
	   always follows the masthead directly). Name links ride mothwing's
	   uniform clickable grammar; the trailing-fact voices (.count/.kind)
	   stay shared in mothwing.css. */
	ol.letters {
		--stack-gap: 2.6rem;
		list-style: none;
		padding: 0;
	}

	ol.letters > li {
		border-top: 1px solid var(--hair);
		padding-block: 1.6rem;
	}

	/* the letter waypoint wears the dim caps voice, a touch bigger and
	   looser than .cap; rows share one baseline with their trailing facts */
	ol.letters h2 {
		font-size: 0.8rem;
		letter-spacing: 0.14em;
	}

	ul.names {
		list-style: none;
		padding: 0;
		margin-top: 1.1rem;
		font-size: 1.3rem;
		line-height: 1.3;
	}

	ul.names a {
		font-family: 'Instrument Serif', Georgia, serif;
	}

	/* names inherit their color from the row grammar: the whole entry is
	   one clickable — violet at rest, brighter-violet hover */
	ul.names li {
		display: flex;
		align-items: baseline;
		/* trailing-fact spacing is the .count/.kind voices' own margin —
		   one source, so archive rows and ledger rows stay level */
		gap: 0;
	}

	ul.names li + li {
		margin-top: var(--rh);
	}

	@media (min-width: 48em) {
		ul.names {
			font-size: 1.4rem;
		}
	}

	@media (min-width: 64em) {
		/* letters hang in the left margin, names flow right */
		ol.letters > li {
			display: grid;
			grid-template-columns: 4.5rem minmax(0, 1fr);
			column-gap: 2.5rem;
			align-items: baseline;
			padding-block: 2rem;
		}

		ul.names {
			margin-top: 0;
			font-size: 1.5rem;
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1rem 2.5rem;
		}

		ul.names li + li {
			margin-top: 0;
		}
	}
</style>
