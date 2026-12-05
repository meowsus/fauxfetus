<script lang="ts">
	import { formatDateShort } from '../helpers/format';

	// The homepage news front page: newest posts with their caps dates,
	// serif headlines, italic excerpts — three across at width. Empty
	// catalogs (a fresh checkout) render the quiet fallback line.
	interface NewsEntry {
		date: string;
		excerpt: string;
		slug: string;
		title: string;
	}

	interface Props {
		posts: NewsEntry[];
		/** Resolved post hrefs: the URL law stays app-side (newsPath +
		 *  resolve) and the closure rides in. */
		toHref: (entry: NewsEntry) => string;
	}

	let { posts, toHref }: Props = $props();
</script>

{#if posts.length > 0}
	<ol class="newslist">
		{#each posts as post (post.slug)}
			<li>
				<p class="cap dim date">
					<time datetime={post.date}>{formatDateShort(post.date)}</time>
				</p>
				<h3>
					<a href={toHref(post)}>{post.title}</a>
				</h3>
				<p class="excerpt">{post.excerpt}</p>
			</li>
		{/each}
	</ol>
{:else}
	<p>No news posts yet.</p>
{/if}

<style>
	/* homepage's three-across front page of the news ledger */
	ol.newslist {
		list-style: none;
		padding: 0;
		margin-top: 2rem;
	}

	ol.newslist li {
		padding-block: 2rem;
	}

	ol.newslist li + li {
		border-top: 1px solid var(--hair);
	}

	ol.newslist li:first-child {
		padding-top: 0.5rem;
	}

	.newslist .date {
		letter-spacing: 0.14em;
		font-variant-numeric: tabular-nums lining-nums;
	}

	.newslist h3 {
		font-family: 'Instrument Serif', Georgia, serif;
		font-weight: 400;
		font-size: 1.75rem;
		line-height: 1.15;
		margin-top: 0.5rem;
		text-wrap: balance;
	}

	/* display headlines rest ink on pointer devices — the recipe is
	   “ink at rest, violet on intent”: the serif headline is the band's
	   content, and the excerpt beneath it is already dim — a violet rest
	   over that reads louder than the news should. The uniform violet
	   rest IS the touch grammar (hover never arrives on coarse pointers,
	   so the color stays the only affordance signal there). Focus keeps
	   the shared outline; hover re-declared in-voice, since the scoped
	   rest rule would otherwise outrank the global a:hover. */
	.newslist h3 a {
		color: var(--ink);
	}

	.newslist h3 a:hover {
		color: var(--violet-hi);
	}

	@media (hover: none), (pointer: coarse) {
		.newslist h3 a {
			color: var(--violet);
		}
	}

	.newslist .excerpt {
		font-family: 'Instrument Serif', Georgia, serif;
		font-style: italic;
		color: var(--dim);
		margin-top: 0.6rem;
	}

	@media (min-width: 64em) {
		/* news: front page, three across */
		ol.newslist {
			display: grid;
			grid-template-columns: repeat(3, 1fr);
			gap: 3rem;
			margin-top: 1.5rem;
		}

		ol.newslist li {
			padding-block: 0;
		}

		ol.newslist li + li {
			border-top: 0;
			border-left: 1px solid var(--hair);
			padding-left: 3rem;
		}

		ol.newslist li:first-child {
			padding-left: 0;
			padding-top: 0;
		}

		.newslist h3 {
			font-size: 1.95rem;
		}
	}
</style>
