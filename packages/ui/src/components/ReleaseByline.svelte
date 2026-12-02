<script lang="ts">
	import type { CompilationKind } from '@fauxfetus/data-generator';
	import type { Snippet } from 'svelte';

	// The credit line beneath a release masthead: "by …" for own albums
	// and comp performer tracks, the split roll call ("a split release
	// between X & Y" — performers are named up front, so no head count),
	// or the compilation's artist count. The download link rides the
	// right edge via the children snippet.
	interface Props {
		artists: { name: string; slug: string }[];
		children?: Snippet;
		kind: CompilationKind | 'own';
		/** Resolved artist hrefs: the URL law stays app-side (artistPath +
		 *  resolve) and the closure rides in. */
		toArtistHref: (artist: { name: string; slug: string }) => string;
	}

	let { artists, children, kind, toArtistHref }: Props = $props();

	// Own albums and track pages credit exactly one artist; an empty prop
	// is a data error, and the guard renders it as an honestly blank lead.
	const lead = $derived(artists[0]);

	const separator = (index: number): ' & ' | ', ' => (index === artists.length - 1 ? ' & ' : ', ');
</script>

<p class="byline">
	<span class="who">
		{#if kind === 'own' && lead}
			by <a href={toArtistHref(lead)}>{lead.name}</a>
		{:else if kind === 'split'}
			a split release between
			{#each artists as artist, i (artist.slug)}
				{#if i > 0}{separator(i)}{/if}<a href={toArtistHref(artist)}>{artist.name}</a>
			{/each}
		{:else}
			a compilation with <b class="tnum">{artists.length.toLocaleString('en-US')}</b>
			{artists.length === 1 ? 'artist' : 'artists'}
		{/if}
	</span>
	{@render children?.()}
</p>

<style>
	/* credit line beneath a detail masthead: the “by …” credit left, the
	   download right. Same weights as the index masthead's sub line: dim
	   lead-in, lifted name. Links ride mothwing's uniform clickable
	   grammar (violet rest, brighter hover). The stamp paddings that bind
	   the download to this row stay global (.byline a.dl) since it renders
	   a child component's anchor. */
	.byline {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		margin-top: 1.1rem;
	}

	.byline .who {
		color: var(--dim);
		font-weight: 300;
	}

	.byline .who a {
		/* color rides mothwing's uniform clickable grammar */
		font-size: 1.08rem;
	}
</style>
