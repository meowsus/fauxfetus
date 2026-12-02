<script lang="ts">
	import type { Snippet } from 'svelte';

	// The labelled section wrapper: an aria-labelledby section whose heading
	// wears the ledger label voice — untracked dim caps by default, or the
	// tracked dim metadata voice for side-note ledgers like related artists
	// (labels are not clickable, so they ride dim, never violet).
	// Rhythm: `variant` tightens the detail pages' 4.5rem beat (they share
	// one pause instead of the homepage's wider one); `after` marks the
	// afterthought ledgers that tuck in sooner still. `class` is the
	// caller's rhythm escape hatch — one page-local deep breath (the
	// homepage news beat) without forking the component; everything else
	// rides the shared page beat (app.css's main stack). `aside` is the
	// header line's right-hand rider — the release-byline grammar (label
	// leads, a short link rides the right edge); the homepage news
	// section's index link is the one user.
	interface Props {
		after?: boolean;
		aside?: Snippet;
		children: Snippet;
		/** page-local rhythm escape hatch — the class lands on the section element */
		class?: string;
		label: string;
		variant?: 'tight';
		voice?: 'cap' | 'lbl';
	}

	let {
		after = false,
		aside,
		children,
		class: sectionClass = '',
		label,
		variant,
		voice = 'lbl'
	}: Props = $props();

	const id = $derived(label.toLowerCase().replace(/\s+/g, '-'));
</script>

<section
	class={sectionClass}
	class:afterthought={after}
	class:tight={variant === 'tight'}
	aria-labelledby={id}
>
	<div class="head">
		<h2 class={voice === 'cap' ? 'cap dim' : 'lbl'} {id}>{label}</h2>
		{#if aside}{@render aside()}{/if}
	</div>
	{@render children()}
</section>

<style>
	/* the header line: flex row with the aside rider baseline-locked to
	   the right edge (release-byline grammar). With no aside it carries
	   one child — layout-identical to a lone block label. */
	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		column-gap: 2rem;
	}

	/* opener #2: untracked caps label — dim group voice above ledgers
	   (headings aren't click targets: no violet here) */
	.lbl {
		font-size: 0.72rem;
		font-weight: 500;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: var(--dim);
	}

	/* detail pages tuck their sections in sooner than the shared beat */
	.tight {
		--stack-gap: var(--beat-tight);
	}

	/* the related line / afterthought: it tucks in sooner still — its label
	   wears the metadata voice (.cap), not this ledger's .lbl */
	.afterthought {
		--stack-gap: var(--beat-aside);
	}
</style>
