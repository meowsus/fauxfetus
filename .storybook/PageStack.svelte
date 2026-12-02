<script lang="ts">
	import type { Snippet } from 'svelte';

	// The workbench's page stack: stories render inside the app shell's
	// main and inherit the prod beat (app.css sets --stack-gap on main) —
	// rhythm comes from the layout system, never the component.
	let { children }: { children?: Snippet } = $props();
</script>

<main class="stack">
	{@render children?.()}
</main>
