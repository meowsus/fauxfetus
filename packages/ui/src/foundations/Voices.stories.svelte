<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// The shared-voices sheet: every class that still lives in the mothwing
	// base layer (packages/ui/src/css/mothwing.css), because several
	// components render it and one presentation is the point. These are
	// the layer's reuse candidates — mount them directly, never re-derive
	// local copies: .cap/.cap.dim (tracked caps, short labels and nav only
	// — body text never tracked), .tnum (honest figure widths),
	// .count/.kind (the trailing facts beside a leading name), .note (the
	// serif-italic aside) and .vh (visually hidden, the a11y counterpoint).
	// The base layer keeps exactly one cross-component coupling instead of
	// a voice: .byline a.dl (ReleaseByline sizing DownloadLink's anchor —
	// see Base/Links). Row skeletons and stamps are component-owned
	// now (ArchiveList, Ledger, TrackRow); the composed row below mirrors
	// the Ledger flat-row recipe verbatim and names its owner.
	const { Story } = defineMeta({
		title: 'Base/Voices'
	});
</script>

<Story name="Tracked caps (.cap / .cap.dim)" asChild>
	<div class="demo-caps">
		<a class="cap" href="artists/">Artists</a>
		<span class="cap dim">Related artists</span>
		<span class="cap dim tnum">1996–2026</span>
	</div>
</Story>

<Story name="Tabular figures (.tnum)" asChild>
	<p>
		Low Orbit runs <span class="tnum">42:00</span> total across
		<span class="tnum">12</span> tracks — columns of times stay level.
	</p>
</Story>

<Story name="Trailing count (.count)" asChild>
	<p class="demo-lead">
		<a href="artists/fen-marrow">Fen Marrow</a>
		<span class="count">4 albums</span>
	</p>
</Story>

<Story name="Acid kind tag (.kind)" asChild>
	<p class="demo-lead">
		<a href="compilations/signal-garden">Signal Garden</a>
		<span class="kind">compilation</span>
		<span class="count">12 tracks</span>
	</p>
</Story>

<Story name="Composed row (count + kind on a ledger row)" asChild>
	<ol class="rowlist">
		<li>
			<a href="artists/fen-marrow">Fen Marrow</a>
			<span class="count">4 albums</span>
		</li>
		<li>
			<a href="compilations/cold-lamper-j-mono">The Cold Lamper / J. Mono Split</a>
			<span class="kind">split</span>
			<span class="count">6 tracks</span>
		</li>
	</ol>
</Story>

<Story name="Serif-italic note (.note)" asChild>
	<p class="note">No master tapes survive for the 2002 sessions — the files are the archive.</p>
</Story>

<Story name="Visually hidden (.vh)" asChild>
	<p>
		Mounted here for the reader, present for the screen reader:
		<span class="vh">current track: Static Bloom</span>
	</p>
</Story>

<style>
	/* demo layout only */
	.demo-caps {
		display: flex;
		gap: 2.5rem;
		align-items: baseline;
	}

	/* the leading-name fragment rides the component ledger row's serif
	   voice, so the trailing facts read where they really live */
	.demo-lead {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1.3rem;
		line-height: 1.3;
	}

	/* row skeleton mirrored verbatim from @fauxfetus/ui Ledger (flat
	   mode) — the skeletons + stamps are component-owned; only the shared
	   voices above come from the mothwing base layer */
	.rowlist {
		list-style: none;
		padding: 0;
		margin-top: 1.6rem;
	}

	.rowlist li {
		display: flex;
		align-items: baseline;
		border-top: 1px solid var(--hair);
	}

	.rowlist a {
		font-family: 'Instrument Serif', Georgia, serif;
		font-size: 1.45rem;
	}
</style>
