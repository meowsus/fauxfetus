<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import { formatDateMonthDay } from '../helpers/format';

	// The news index: every post under its own serif year heading, each
	// entry hanging its date in a left column at width. Posts arrive
	// newest-first from the load; insertion order preserves it per year
	// bucket.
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

	const yearGroups = $derived.by(() => {
		const map = new SvelteMap<number, NewsEntry[]>();
		for (const post of posts) {
			const year = Number(post.date.slice(0, 4));
			const bucket = map.get(year) ?? [];
			bucket.push(post);
			map.set(year, bucket);
		}
		return [...map.entries()];
	});
</script>

<ol class="years">
	{#each yearGroups as [year, yearPosts] (year)}
		<li class="year">
			<h2 class="yr">
				{year}
				<span class="dim tnum">{yearPosts.length} {yearPosts.length === 1 ? 'post' : 'posts'}</span>
			</h2>
			<ol class="entries">
				{#each yearPosts as post (post.slug)}
					<li>
						<a href={toHref(post)}>
							<span class="cap dim tnum dt">{formatDateMonthDay(post.date)}</span>
							<h3>{post.title} →</h3>
							<p class="excerpt">{post.excerpt}</p>
						</a>
					</li>
				{/each}
			</ol>
		</li>
	{/each}
</ol>

<style>
	/* year-led archive; at width each entry hangs its date in a left
	   column. It follows the masthead directly, so its beat rides the
	   page stack */
	ol.years {
		--stack-gap: 3.6rem;
		list-style: none;
		padding: 0;
	}

	li.year + li.year {
		margin-top: 3.2rem;
	}

	.yr {
		font-family: 'Instrument Serif', Georgia, serif;
		font-weight: 400;
		font-size: 2.1rem;
		line-height: 1;
		letter-spacing: -0.01em;
	}

	.yr .dim {
		font-family: 'Space Grotesk', system-ui, sans-serif;
		font-size: 0.8rem;
		font-weight: 300;
		margin-left: 0.5rem;
		opacity: 0.8;
	}

	ol.entries {
		list-style: none;
		padding: 0;
		margin-top: 1.2rem;
	}

	ol.entries > li {
		border-top: 1px solid var(--hair);
		padding-block: 1.5rem;
	}

	ol.entries a {
		display: block;
	}

	.entries .dt {
		display: inline-block;
		padding-block: 0.35em;
	}

	.entries h3 {
		font-family: 'Instrument Serif', Georgia, serif;
		font-weight: 400;
		font-size: 1.45rem;
		line-height: 1.25;
		margin-top: 0.3rem;
	}

	.entries .excerpt {
		color: var(--dim);
		margin-top: 0.3rem;
		font-weight: 300;
		max-width: 54ch;
	}

	/* the whole entry row is one clickable: the title rides the anchor's
	   uniform violet, brightening on hover; the date and excerpt keep
	   their dim label voices inside it */

	@media (min-width: 48em) {
		.entries h3 {
			font-size: 1.65rem;
		}
	}

	@media (min-width: 64em) {
		/* each entry hangs its date in a left column, baseline-locked */
		ol.entries a {
			display: grid;
			grid-template-columns: 5.5rem minmax(0, 1fr);
			column-gap: 2.5rem;
			align-items: baseline;
		}

		.entries .dt {
			grid-column: 1;
			grid-row: 1;
			padding-top: 0.5em;
		}

		.entries h3 {
			font-size: 1.75rem;
			margin-top: 0;
			grid-column: 2;
			grid-row: 1;
		}

		.entries .excerpt {
			grid-column: 2;
			max-width: 46ch;
		}
	}
</style>
