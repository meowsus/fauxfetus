<script lang="ts">
	import { resolve } from '$app/paths';
	import type { CompilationKind } from '@fauxfetus/data-generator';

	interface ReleaseRow {
		kind: CompilationKind;
		name: string;
		/** All performers on the release, artist display order. */
		performerNames: string[];
		slug: string;
		trackCount: number;
	}

	let { releases }: { releases: ReleaseRow[] } = $props();

	/** House list voice: "A", "A & B", "A, B & C" — plain text so the row
	 * stays a single anchor (performer links live on the release page). */
	function formatPerformerNames(names: string[]): string {
		if (names.length === 0) return '';
		if (names.length === 1) return names[0] ?? '';
		const last = names.at(-1) ?? '';
		return `${names.slice(0, -1).join(', ')} & ${last}`;
	}
</script>

<ul class="releases">
	{#each releases as release (release.slug)}
		<li>
			<a href={resolve(`compilations/${release.slug}`)}>{release.name}</a>
			<span class="facts">
				<span class="cap dim">{release.kind}</span>
				{release.trackCount}
				{release.trackCount === 1 ? 'track' : 'tracks'}
				{#if release.performerNames.length > 1}
					· with {formatPerformerNames(release.performerNames)}
				{/if}
			</span>
		</li>
	{/each}
</ul>

<style>
	ul.releases {
		list-style: none;
		padding: 0;
	}

	ul.releases li + li {
		margin-top: 0.8rem;
	}

	ul.releases .facts {
		color: var(--dim);
		display: block;
		font-size: 0.85rem;
		margin-top: 0.15rem;
	}
</style>
