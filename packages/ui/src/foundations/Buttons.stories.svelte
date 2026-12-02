<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// The element-grammar sheet for <button>. The whole contract is the
	// global mothwing reset — font and color inherit, no background, no
	// border, pointer cursor, violet focus ring — and there is deliberately
	// no shared Button component: the site's triggers are text chips,
	// player glyphs, and ledger-row caps triggers, each a consumer-scoped
	// voice. The scoped rules below mirror the canonical recipes verbatim
	// and say which component owns the real styles.
	const { Story } = defineMeta({
		title: 'Base/Buttons'
	});
</script>

<Story name="Text button (the reset contract)" asChild>
	<div class="demo-row">
		<button type="button">Email</button>
		<button type="button">Radio</button>
		<button type="button">Update</button>
	</div>
</Story>

<Story name="Nav text button (link parity)" asChild>
	<nav aria-label="Main">
		<ul>
			<li><a href="/">Artists</a></li>
			<li><button type="button">Radio</button></li>
		</ul>
	</nav>
</Story>

<Story name="Affordance chip (Update pill voice)" asChild>
	<div class="demo-chip">
		<button type="button">Update</button>
	</div>
</Story>

<Story name="Glyph buttons (player pill)" asChild>
	<div class="demo-glyphs">
		<button aria-label="Previous track" class="glyph" type="button">
			<svg
				aria-hidden="true"
				fill="none"
				height="16"
				stroke="currentColor"
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="1.8"
				viewBox="0 0 24 24"
				width="16"
			>
				<path d="m13 6-5 6 5 6M19 6l-5 6 5 6" />
			</svg>
		</button>
		<button aria-label="Play" class="glyph play" type="button">
			<svg aria-hidden="true" fill="currentColor" height="14" viewBox="0 0 24 24" width="14">
				<path d="M8 5.4v13.2L19.5 12z" />
			</svg>
		</button>
	</div>
</Story>

<Story name="Ledger row trigger (caps plate)" asChild>
	<ol class="rowlist">
		<li>
			<a href="artists/fen-marrow/phosphor-veil/static-bloom">
				<span class="no tnum dim">01</span>
				<span class="trname">Static Bloom</span>
			</a>
			<button aria-label="Play Static Bloom" class="cap dim" type="button">play</button>
		</li>
		<li>
			<a href="artists/fen-marrow/phosphor-veil/low-orbit">
				<span class="no tnum dim">02</span>
				<span class="trname">Low Orbit</span>
			</a>
			<button aria-label="Play Low Orbit" class="cap dim" type="button">play</button>
		</li>
	</ol>
</Story>

<style>
	/* demo layout only */
	.demo-row,
	.demo-chip {
		display: flex;
		gap: 2.5rem;
	}

	/* nav voice mirrored from Navbar: a and button share the global
	   uniform grammar (violet at rest, brighter-violet hover) — nothing
	   local to re-declare */
	nav[aria-label='Main'] ul {
		list-style: none;
		padding: 0;
		display: flex;
		gap: 2.5rem;
	}

	/* Update pill voice mirrored verbatim from UpdateNotification */
	.demo-chip button {
		color: var(--violet);
		padding: 0.3em 0.4em;
		border-radius: 2px;
	}

	.demo-chip button:hover {
		color: var(--violet-hi);
	}

	/* player glyph recipe mirrored verbatim from the Player pill */
	.demo-glyphs {
		display: flex;
		align-items: center;
		gap: 0.15rem;
	}

	.glyph {
		width: 42px;
		height: 42px;
		display: grid;
		place-items: center;
		border-radius: 50%;
	}

	.glyph.play {
		width: 48px;
		height: 48px;
		background: var(--violet);
		color: var(--bg);
	}

	/* the play chip keeps its plate; hover brightens to the token */
	.glyph.play:hover {
		background: var(--violet-hi);
		color: var(--bg);
	}

	/* ledger row trigger mirrored verbatim from TrackRow: a caps plate on
	   the row's right edge riding the uniform clickable grammar */
	.rowlist {
		list-style: none;
		padding: 0;
		margin-top: 1.6rem;
	}

	.rowlist > li {
		border-top: 1px solid var(--hair);
		display: flex;
		align-items: baseline;
	}

	.rowlist > li:last-child {
		border-bottom: 1px solid var(--hair);
	}

	.rowlist a {
		flex: 1;
		display: flex;
		align-items: baseline;
		gap: 1.1rem;
		padding-block: 1.05rem;
	}

	.rowlist .no {
		font-size: 0.72rem;
		letter-spacing: 0.08em;
		min-width: 1.9rem;
	}

	.rowlist .trname {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1.3rem;
		line-height: 1.3;
	}

	.rowlist button {
		align-self: stretch;
		display: grid;
		place-items: center;
		padding-inline: 0.5rem;
	}
</style>
