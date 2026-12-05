<script lang="ts">
	import type { CompilationKind } from '@fauxfetus/data-generator';
	import { formatDateShort } from '../helpers/format';

	// The shared name-ledger: one row grammar over the two catalog
	// skeletons. Flat mode renders ul.music (em-dash serif rows — the
	// artist pages' release indexes and the news post's catalog mentions);
	// grouped mode renders ol.ledger, the homepage's date-stamped
	// "Recently added" grammar (hairline date rows, hanging violet caps,
	// two-up items at width). Skeletons and the rider voice (.albs) live
	// in the scoped block below; row links ride mothwing's uniform
	// clickable grammar. Trailing-fact voices (.count/.kind) stay shared
	// in mothwing.css. The track-count fact rides only the artist detail
	// pages' rows, bare — “12”, never “12 tracks”; every other ledger
	// renders name-only. The em-dash rides outside the rider anchor.
	/** A release row: leads with the release name. kind = first-class
	 *  release (acid tag, anonymous at /compilations/); absent = own
	 *  album. Hrefs are resolved app-side. trackCount is present only on
	 *  the artist detail pages' rows — other callers render name-only. */
	interface ReleaseRow {
		href: string;
		kind?: CompilationKind;
		name: string;
		trackCount?: number;
	}

	/** An artist-fronted row: the mentioning artist with a data-true tag
	 *  (`new artist`) or album riders hanging after. */
	interface ArtistRow {
		href: string;
		name: string;
		riders?: { href: string; name: string; trackCount?: number }[];
		tag?: string;
	}

	type LedgerRow = (ReleaseRow | ArtistRow) & {
		/** Row identity within a list: set it when hrefs repeat (the same
		 *  artist fronting several own-album rows in one homepage group). */
		key?: string;
	};

	// The row faces discriminate on the presence of optional keys, which
	// `in` can't narrow on the false path — guard it once, honestly.
	const isArtistRow = (item: LedgerRow): item is ArtistRow => 'riders' in item || 'tag' in item;

	interface Props {
		/** Grouped mode (ol.ledger): date-stamped homepage groups. */
		groups?: {
			/** ISO date — drives both the cap and its <time>. */
			date: string;
			/** Resolved post permalink — the cap's href. */
			href: string;
			rows: LedgerRow[];
			slug: string;
		}[];
		/** Flat mode (ul.music). */
		rows?: LedgerRow[];
	}

	let { groups, rows }: Props = $props();
</script>

{#snippet count(trackCount: number)}
	<span class="count">{trackCount}</span>
{/snippet}

{#snippet row(item: LedgerRow)}
	<li>
		{#if isArtistRow(item)}
			<a href={item.href}>{item.name}</a>
			{#if item.tag}<span class="kind">{item.tag}</span>{/if}
			{#if item.riders && item.riders.length > 0}
				<span class="albs">
					{#each item.riders as rider (rider.href)}
						—
						<a href={rider.href}>
							{rider.name}
							{#if 'trackCount' in rider}{@render count(rider.trackCount)}{/if}
						</a>
					{/each}
				</span>
			{/if}
		{:else}
			<a href={item.href}>{item.name}</a>
			{#if item.kind}<span class="kind">{item.kind}</span>{/if}
			{#if 'trackCount' in item}{@render count(item.trackCount)}{/if}
		{/if}
	</li>
{/snippet}

{#if groups?.length}
	<ol class="ledger">
		{#each groups as group (group.slug)}
			<li>
				<p class="ledger-date">
					<a class="cap" href={group.href}>
						<time datetime={group.date}>{formatDateShort(group.date)}</time>
					</a>
				</p>
				<ul>
					{#each group.rows as item (item.key ?? item.href)}{@render row(item)}{/each}
				</ul>
			</li>
		{/each}
	</ol>
{:else if rows}
	<ul class="music">
		{#each rows as item (item.key ?? item.href)}{@render row(item)}{/each}
	</ul>
{/if}

<style>
	/* the name-ledger skeletons: flat mode (ul.music) is the artist
	   pages' release indexes and the news post's catalog mentions;
	   grouped mode (ol.ledger) is the homepage's "Recently added"
	   grammar. Row links are plain clickable things — mothwing's uniform
	   violet at rest, brighter-violet hover. The trailing-fact voices
	   (.count/.kind) stay shared in mothwing.css. */
	ul.music {
		list-style: none;
		padding: 0;
		margin-top: var(--rh-1);
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1.45rem;
		line-height: 1.35;
	}

	ul.music li {
		border-top: 1px solid var(--hair);
		padding-block: 1.05rem;
		padding-left: 1.7rem;
		text-indent: -1.7rem;
	}

	ul.music li::before {
		content: '—';
		color: var(--dim);
		margin-right: 0.45em;
	}

	/* the album rider beside a mentioning artist: serif italic dim; the
	   rider links ride the uniform clickable grammar */
	.albs {
		color: var(--dim);
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1rem;
		font-style: italic;
	}

	/* grouped mode — hairline date rows, dates hanging left in violet
	   caps, em-dash items two-up inside each date */
	ol.ledger {
		list-style: none;
		padding: 0;
		margin-top: var(--beat-list);
	}

	ol.ledger > li + li {
		margin-top: 3rem;
	}

	.ledger-date .cap {
		font-variant-numeric: tabular-nums lining-nums;
		letter-spacing: 0.14em;
	}

	/* date caps are clickable — violet at rest (global), brighter on
	   hover (global); the old ink-reversal hover is retired */

	ol.ledger ul {
		list-style: none;
		padding: 0;
		margin-top: 1.1rem;
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1.45rem;
		line-height: 1.35;
	}

	ol.ledger ul li {
		padding-left: 1.7rem;
		text-indent: -1.7rem;
		margin-top: 0.55rem;
	}

	ol.ledger ul li::before {
		content: '—';
		color: var(--dim);
		margin-right: 0.45em;
	}

	@media (min-width: 48em) {
		ul.music {
			font-size: 1.6rem;
		}

		ol.ledger ul {
			font-size: 1.55rem;
		}
	}

	@media (min-width: 64em) {
		/* dates hang in the left margin, items flow right */
		ol.ledger {
			margin-top: 1.5rem;
		}

		ol.ledger > li {
			display: grid;
			grid-template-columns: 11rem minmax(0, 1fr);
			align-items: baseline;
			border-top: 1px solid var(--hair);
			column-gap: 2.5rem;
			padding-block: 1.9rem;
		}

		ol.ledger > li + li {
			margin-top: 0;
		}

		ol.ledger ul {
			margin-top: 0;
			font-size: 1.6rem;
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1rem 2.5rem;
		}

		ol.ledger ul li {
			margin-top: 0;
		}
	}
</style>
