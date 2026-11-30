<script lang="ts">
	import type { CompilationKind } from '@fauxfetus/data-generator';
	import { resolve } from '$app/paths';

	/** One album-ledger row. Own albums carry their artistSlug and link
	 *  into /artists/…; appears-on releases carry their release kind and
	 *  link into /compilations/… (slugs there are artist-anonymous). */
	type Album =
		| { artistSlug: string; name: string; slug: string; trackCount: number }
		| { kind: CompilationKind; name: string; slug: string; trackCount: number };

	let {
		albums
	}: {
		albums: Album[];
	} = $props();
</script>

<ul class="music">
	{#each albums as album (album.slug)}
		<li>
			{#if 'kind' in album}
				<a href={resolve(`compilations/${album.slug}`)}>{album.name}</a>
			{:else}
				<a href={resolve(`artists/${album.artistSlug}/${album.slug}`)}>{album.name}</a>
			{/if}
			<span class="count">
				{album.trackCount}
				{album.trackCount === 1 ? 'track' : 'tracks'}
			</span>
		</li>
	{/each}
</ul>
