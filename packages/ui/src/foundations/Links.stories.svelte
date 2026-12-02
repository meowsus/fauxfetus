<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import DownloadLink from '../components/DownloadLink.svelte';

	// The element-grammar sheet for <a>, not a component story: every link
	// on the site is a plain anchor under the global mothwing rules —
	// violet at rest, brighter violet on hover, violet focus ring. The
	// voices (.cap/.cap.dim) ride the same element, and the dim anchor
	// voice carries its own brighter hover in mothwing (a.cap.dim:hover)
	// — the affordance lives with the voice, not re-mirrored per
	// consumer. The stories below compose the real pieces; the only
	// scoped rule is structure copied from the canonical owner
	// (ReleaseByline), which declares no colors.
	const { Story } = defineMeta({
		title: 'Base/Links'
	});
</script>

<Story name="Body link (uniform violet grammar)" asChild>
	<p>
		Static Bloom joined <a href="artists/bornpilot/low-orbit">Low Orbit</a>
		on the shelf; the ledger grew a row.
	</p>
</Story>

<Story name="Tracked caps voices" asChild>
	<div class="demo-voices">
		<a class="cap" href="/">Artists</a>
		<a class="cap dim" href="/">← News</a>
	</div>
</Story>

<Story name="Download affordance (interaction color)" asChild>
	<div class="demo-dl">
		<DownloadLink href="/dl/bornpilot/low-orbit/" kind="zip" />
		<DownloadLink
			filename="01-static-bloom.mp3"
			href="/audio/bornpilot/low-orbit/01-static-bloom.mp3"
			kind="mp3"
		/>
	</div>
</Story>

<Story name="Credit link (ReleaseByline recipe)" asChild>
	<p class="byline">
		<span class="who"><a href="artists/fen-marrow">Fen Marrow</a></span>
	</p>
</Story>

<style>
	/* demo layout only */
	.demo-voices,
	.demo-dl {
		display: flex;
		gap: 2.5rem;
	}

	/* the ReleaseByline recipe verbatim: the mast credit rides mothwing's
	   uniform clickable grammar (violet at rest, brighter on hover — the
	   component declares structure only); the .cap.dim voice needs nothing:
	   its hover ships with the voice in mothwing */
	.byline .who a {
		font-size: 1.08rem;
	}
</style>
