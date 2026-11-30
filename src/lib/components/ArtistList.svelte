<script lang="ts">
	import { resolve } from '$app/paths';
	import { SvelteMap } from 'svelte/reactivity';

	let {
		artists
	}: {
		artists: { slug: string; name: string; albumCount: number }[];
	} = $props();

	/** Letter bin = first character of the name, with "The" prefixes ignored —
	 *  'The Barco Project' files under B. The catalog array is already sorted on
	 *  this same stripped key (DataGenerator), so insertion order keeps each bin
	 *  alphabetical with 'The …' names in their stripped position. Non A–Z
	 *  (digits, symbols) bucket under '#'. */
	const letterFor = (name: string): string => {
		const key = name.replace(/^the\s+/i, '');
		const first = key.charAt(0).toUpperCase();
		return /[A-Z]/.test(first) ? first : '#';
	};

	const anchorFor = (letter: string): string =>
		letter === '#' ? 'artists-other' : `artists-${letter.toLowerCase()}`;

	const groups = $derived.by(() => {
		const map = new SvelteMap<string, { slug: string; name: string; albumCount: number }[]>();
		for (const artist of artists) {
			const letter = letterFor(artist.name);
			const bucket = map.get(letter) ?? [];
			bucket.push(artist);
			map.set(letter, bucket);
		}
		// Artists arrive pre-sorted from the load (The-less alphabetical, symbols first);
		// insertion order keeps the bins alphabetical.
		return [...map.entries()];
	});
</script>

<ol class="letters">
	{#each groups as [letter, group] (letter)}
		<li>
			<h2 id={anchorFor(letter)} class="cap dim tnum">{letter}</h2>
			<ul class="names">
				{#each group as artist (artist.slug)}
					<li>
						<a href={resolve(`artists/${artist.slug}`)}>{artist.name}</a>
						{#if artist.albumCount > 1}
							<span class="count dim tnum">{artist.albumCount}</span>
						{/if}
					</li>
				{/each}
			</ul>
		</li>
	{/each}
</ol>
