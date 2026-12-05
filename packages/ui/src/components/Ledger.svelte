<script lang="ts">
	import type { CompilationKind } from '@fauxfetus/data-generator';
	import { formatDateShort } from '../helpers/format';

	// The shared name-ledger: one row grammar over the two catalog
	// skeletons. Flat mode renders ul.music (em-dash serif rows — the
	// artist pages' release indexes and the news post's catalog mentions);
	// grouped mode renders ol.ledger, the homepage's date-stamped
	// "Recently added" grammar (hairline date rows, hanging dim caps,
	// balanced two-up items at width). Skeletons and the rider voice
	// (.albs) live in the scoped block below; row links ride mothwing's
	// uniform clickable grammar — with two display-register exceptions
	// (see the .albs rule): riders rest dim, and group dates ride
	// .cap.dim because labels are not clickable.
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
				<p class="ledger-date cap dim">
					<time datetime={group.date}>{formatDateShort(group.date)}</time>
				</p>
				<ul class:solo={group.rows.length === 1}>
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
	   riders rest dim too — they're texture beside the lead name, so the
	   violet rest that rides the global anchor is overridden here (labels
	   of the band's one violet voice); pointer intent brightens */
	.albs {
		color: var(--dim);
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1rem;
		font-style: italic;
	}

	.albs a {
		color: var(--dim);
	}

	.albs a:hover {
		color: var(--violet-hi);
	}

	/* grouped mode — hairline date rows, dim caps; em-dash items fill
	   balanced columns inside each date at width */
	ol.ledger {
		list-style: none;
		padding: 0;
		margin-top: var(--beat-list);
	}

	ol.ledger > li + li {
		margin-top: 3rem;
	}

	.ledger-date {
		font-variant-numeric: tabular-nums lining-nums;
		letter-spacing: 0.14em;
	}

	/* dates ride the .cap.dim voice — labels are not clickable, so they
	   present dim like every other label (the violet caps they used to
	   wear predate the one-violet-voice-per-band homepage grammar) */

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
		/* dates hang in the left margin, items fill balanced columns —
		   CSS columns, not a grid: items are column-major and each
		   column's height is independent, so a multi-line row never
		   stretches the row beside it, and odd counts just end the
		   columns unevenly instead of leaving trailing holes */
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
			columns: 2;
			column-gap: 2.5rem;
		}

		ol.ledger ul li {
			/* inter-item spacing rides margin-bottom so a column's top
			   stays flush with its sibling's top */
			margin-top: 0;
			margin-bottom: 0.55rem;
			break-inside: avoid;
		}

		/* a group with one lone row gives that row the whole width —
		   no empty right half parked beside it */
		ol.ledger ul.solo {
			columns: 1;
		}
	}
</style>
