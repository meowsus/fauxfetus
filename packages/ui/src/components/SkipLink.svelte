<script lang="ts">
	// Keyboard users' first tab stop: the skip link is visually hidden
	// until it takes focus, then parks itself above the nav. One shared
	// target — the layout's `<main>` anchor — so no prop surface.
</script>

<a class="skip-link" href="#main">Skip to content</a>

<style>
	/* visually hidden until it takes focus, then parks itself near the
	   top-left over the chrome */
	.skip-link {
		position: absolute;
		left: -9999px;
		top: 0;
		background: var(--violet);
		color: var(--bg);
		padding: 0.5em 1em;
		z-index: 99;
		font-size: 0.8rem;
	}

	/* keep the inversion text stable — the global a:hover must not swap
	   the bg-colored label on top of its violet ground */
	.skip-link,
	.skip-link:hover {
		color: var(--bg);
	}

	.skip-link:focus-visible {
		left: 0.5rem;
	}
</style>
