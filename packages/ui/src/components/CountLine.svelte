<script lang="ts">
	// The dim stat line beneath a masthead or inside the hero: bolded
	// numbers with digit grouping (3,532 — never 3532), singular nouns
	// pluralized, optional trailing prose, all joined with middots.
	// Thousands separators so counts read with digit grouping.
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
</script>

<p class={voice}>
	{#each items as item, i (i)}
		{#if i > 0}
			·
		{/if}
		{#if 'count' in item}
			<b>{item.count.toLocaleString('en-US')}</b>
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
