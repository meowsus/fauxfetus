<script lang="ts">
	/** One related-artist row: the href is resolved app-side. */
	interface Artist {
		name: string;
		slug: string;
	}

	interface Props {
		artists: Artist[];
		/** Placement law is app-side: resolved archive href per artist. */
		toHref: (artist: Artist) => string;
	}

	let { artists, toHref }: Props = $props();
</script>

<!-- Related artists read as a quiet afterthought: comma-separated names in
     the metadata voice, far from the album ledger's serif prominence. -->
<ul class="related">
	{#each artists as artist (artist.slug)}
		<li><a href={toHref(artist)}>{artist.name}</a></li>
	{/each}
</ul>

<style>
	ul.related {
		list-style: none;
		padding: 0;
		margin-top: 1.1rem;
		font-size: 0.9rem;
		color: var(--dim);
	}

	ul.related li {
		display: inline;
	}

	ul.related li + li::before {
		content: ', ';
	}
</style>
