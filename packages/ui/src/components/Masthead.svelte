<script lang="ts">
	import type { Snippet } from 'svelte';

	// The serif page masthead: the big lowercase subject (an index, an
	// artist, an album, a release, a post title) with its stat line or
	// byline nested beneath. `compact` keeps the error page's tight
	// rhythm instead of the generous masthead air.
	interface Props {
		/** A CountLine (`p.sub`) or a ReleaseByline (`p.byline`). */
		children?: Snippet;
		compact?: boolean;
		title: string;
	}

	let { children, compact = false, title }: Props = $props();
</script>

<div class="mast" class:compact>
	<h1>{title}</h1>
	{@render children?.()}
</div>

<style>
	/* serif page masthead; the sub stat line (CountLine) and byline
	   (ReleaseByline) ride in via the children slot, owning their voices.
	   The mast's own padding owns its beat — the stack adds nothing. */
	.mast {
		--stack-gap: 0;
		padding-block: 3.5rem 0;
	}

	.mast h1 {
		font-family: 'Instrument Serif', Georgia, serif;
		font-weight: 400;
		font-size: clamp(3.4rem, 9vw, 5.5rem);
		line-height: 0.92;
		letter-spacing: -0.01em;
	}

	/* error pages sit well below the chrome; the masthead air is too
	   generous for an error, so they keep the album page's tight pacing */
	.mast.compact {
		padding-block: 1.6rem 0;
	}

	@media (min-width: 48em) {
		.mast {
			padding-block: 4.5rem 0;
		}
	}

	@media (min-width: 64em) {
		.mast {
			padding-block: 5.5rem 0;
		}
	}
</style>
