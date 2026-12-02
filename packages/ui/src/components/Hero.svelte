<script lang="ts">
	import type { Snippet } from 'svelte';

	// The homepage banner: the wordmark, the serif italic eyebrow, and the
	// tagline + stats pair that bottom-lines up with the subtitle at
	// width. The stats render via a counts-voice CountLine.
	interface Props {
		/** The stats column: <CountLine voice="counts" items={…} />. */
		children?: Snippet;
		eyebrow: string;
		tagline: string;
	}

	let { children, eyebrow, tagline }: Props = $props();
</script>

<div class="hero">
	<h1><em>faux</em>fetus</h1>
	<p class="eyebrow">{eyebrow}</p>
	<div class="tagcol">
		<p class="tagline">{tagline}</p>
		{@render children?.()}
	</div>
</div>

<style>
	/* the site's banner: wordmark, italic subtitle, and a right-hand tagline
	   column that holds the tagline + counts line */
	.hero {
		padding-block: 4.5rem 1rem;
	}

	.eyebrow {
		font-family: 'Instrument Serif', Georgia, serif;
		font-style: italic;
		font-size: 1.2rem;
		color: var(--dim);
		/* subtitle: hangs beneath the wordmark, not above it — hugs it on
		   small screens, roomier once the masthead grid takes over */
		margin-top: 0.5rem;
	}

	/* the home wordmark; other pages' mastheads bring their own typography.
	   It wears the dim voice so the always-on white mark leads the top
	   band and the big serif doesn't shout over the header. */
	.hero h1 {
		font-family: 'Instrument Serif', Georgia, serif;
		font-weight: 400;
		color: var(--dim);
		font-size: clamp(4rem, 17vw, 8.5rem);
		line-height: 0.92;
		letter-spacing: -0.01em;
		margin-top: 0;
	}

	.hero h1 em {
		font-style: italic;
	}

	.tagline {
		color: var(--dim);
		font-weight: 300;
		margin-top: 1rem;
		text-wrap: balance;
	}

	@media (min-width: 48em) {
		.hero {
			padding-block: 6rem 1.5rem;
		}

		/* the tablet band breathes full-shell: once the reading cap is gone
		   balance would still hold the text in a half-width even block, so
		   release it here; the masthead column sets it again at 64em */
		.tagline {
			text-wrap: wrap;
		}
	}

	@media (min-width: 64em) {
		/* the masthead's own narrow column sets the measure — the only
		   reading cap in the hero; below 64em the type breathes with the
		   shell (mothwing's no-measure stance) */
		.tagline {
			max-width: 38ch;
			margin-top: 1.6rem;
			text-wrap: balance;
		}

		/* masthead: title left, annotation right, baseline-locked */
		.hero {
			display: grid;
			grid-template-columns: minmax(0, 1.4fr) minmax(0, 0.6fr);
			column-gap: 3rem;
			padding-block: 6.5rem 2rem;
		}

		.hero h1 {
			grid-column: 1;
			grid-row: 1;
			font-size: clamp(8rem, 12vw, 11rem);
			line-height: 0.85;
			margin-top: 0;
		}

		.eyebrow {
			grid-column: 1;
			grid-row: 2;
			margin-top: 1.05rem;
		}

		.tagcol {
			grid-column: 2;
			grid-row: 1 / span 2;
			align-self: end;
			/* right block bottoms out on the same line as the subtitle:
			   one shared visual baseline across the banner */
			text-align: right;
		}
	}
</style>
