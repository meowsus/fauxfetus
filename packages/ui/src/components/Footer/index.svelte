<script lang="ts">
	// Presentational footer: the sitemap href resolves app-side and rides in;
	// GitHub and the click-assembled mailto stay literal.
	import InstallAppButton from './InstallAppButton.svelte';

	interface Props {
		/** Resolved sitemap link. */
		sitemapHref: string;
	}

	let { sitemapHref }: Props = $props();

	/* The address is assembled only at click time so it never ships as a
	 * static `mailto:` string that spambots can scrape (the approach main
	 * used). */
	function handleEmail(): void {
		const u = 'curt';
		const d = 'fauxfetus.net';
		window.location.href = `mailto:${u}@${d}`;
	}
</script>

<footer>
	<nav aria-label="Footer">
		<ul>
			<li><a href="https://github.com/meowsus/fauxfetus">GitHub</a></li>
			<InstallAppButton />
			<li><a href={sitemapHref}>Sitemap</a></li>
			<li><button onclick={handleEmail} type="button">Email</button></li>
		</ul>
	</nav>
</footer>

<style>
	/* footer — minimal centered row of descriptive caps links; 0.55em
	 * vertical padding makes them honest touch targets */
	/* the main→footer pause is page grammar (main + footer in app.css);
	 * the hairline air inside is the footer's own */
	footer {
		border-top: 1px solid var(--hair);
		padding-top: 1.6rem;
	}

	nav ul {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.3rem 1.4rem;
		padding: 0;
	}

	nav a,
	nav button {
		font-size: 0.7rem;
		font-weight: 500;
		letter-spacing: 0.26em;
		text-transform: uppercase;
		display: inline-block;
		padding: 0.55em 0;
	}

	/* the Email “link” is really a button (address is click-assembled);
	 * mothwing's global button reset strips the UA chrome; colors ride
	 * the uniform clickable grammar */

	/* re-declared in-voice: the (0,1,2)-tier rest rule outranks the global
	   a/button:hover */
	nav a:hover,
	nav button:hover {
		color: var(--violet-hi);
	}
</style>
