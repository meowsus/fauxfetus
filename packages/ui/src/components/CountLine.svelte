<script lang="ts">
	// The dim stat line beneath a masthead or inside the hero: bolded
	// numbers with digit grouping (3,532 — never 3532), singular nouns
	// pluralized, optional trailing prose, all joined with middots.
	// Thousands separators so counts read with digit grouping. The
	// middot is a runtime string riding the segment's opening line: bare
	// compile-time text inside/around control blocks gets trimmed
	// asymmetrically by the svelte compiler, which hugged the dot to the
	// previous word.
	interface StatSegment {
		count: number;
		label: string;
		after?: string;
	}
	interface ProseSegment {
		after: string;
	}
	interface Props {
		items: (ProseSegment | StatSegment)[];
		/** 'sub' = the mast stat line; 'counts' = the hero's right-hand stats. */
		voice?: 'counts' | 'sub';
	}

	let { items, voice = 'sub' }: Props = $props();

	// A 0-count segment is noise on this site: the count line describes a
	// slice of the catalog (a comp-only artist has "0 Albums, 0 Tracks"),
	// and "0 Albums" is worse than no mention. Prose-only segments (no
	// count) always ride. Callers pass every relevant stat and let the
	// zeroed ones fall out.
	const visible = $derived(items.filter((item) => !('count' in item) || item.count > 0));
</script>

<p class={voice}>
	{#each visible as item, i (i)}
		{i > 0 ? ' · ' : ''}{#if 'count' in item}<b>{item.count.toLocaleString('en-US')}</b>
			{item.count === 1 ? item.label : `${item.label}s`}{item.after ? ` ${item.after}` : ''}
		{:else}
			{item.after}
		{/if}
	{/each}
</p>

<style>
	/* the hero's right-hand stats */
	.counts {
		color: var(--dim);
		margin-top: 1.1rem;
		font-weight: 300;
		font-variant-numeric: tabular-nums lining-nums;
	}

	/* the mast's stat line — carried into the mast via Masthead's children slot */
	.sub {
		color: var(--dim);
		font-weight: 300;
		margin-top: 0.9rem;
	}

	/* lifted number in either voice */
	b {
		color: var(--ink);
		font-weight: 400;
		font-size: 1.08rem;
	}
</style>
