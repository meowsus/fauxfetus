<script lang="ts">
	import { onMount } from 'svelte';
	import { on } from 'svelte/events';

	interface InstallPromptEvent {
		prompt(): Promise<void>;
		userChoice: Promise<{ outcome: string }>;
	}

	let installPrompt = $state<InstallPromptEvent | null>(null);
	let isInstalled = $state(false);

	// Standalone-mode detection is browser-only; onMount keeps SSR out.
	onMount(() => {
		const nav = window.navigator as Navigator & { standalone?: boolean };
		isInstalled =
			window.matchMedia('(display-mode: standalone)').matches ||
			('standalone' in nav && nav.standalone);
	});

	// svelte/events hands back off-callbacks: the listeners now ride the
	// component lifecycle instead of leaking past unmount.
	$effect(() => {
		const offPrompt = on(window, 'beforeinstallprompt', (e: Event) => {
			e.preventDefault();
			installPrompt = e as unknown as InstallPromptEvent;
		});
		const offInstalled = on(window, 'appinstalled', () => {
			installPrompt = null;
			isInstalled = true;
		});
		return () => {
			offPrompt();
			offInstalled();
		};
	});

	const showInstall = $derived(Boolean(installPrompt && !isInstalled));

	function handleInstallClick() {
		if (!installPrompt) return;
		void installPrompt.prompt();
		void installPrompt.userChoice.then((choice) => {
			if (choice.outcome === 'accepted') installPrompt = null;
		});
	}
</script>

{#if showInstall}
	<!-- renders its own <li> (sibling of the footer's link items), so a
	 * hidden install button leaves no empty list item and the flex gap
	 * closes up around it -->
	<li><button onclick={handleInstallClick} type="button">Install App</button></li>
{/if}

<style>
	/* same voice as the footer's caps links (it renders inside the <footer>
	 * nav, but lives in a child component — so it carries its own styles);
	 * color rides mothwing's uniform clickable grammar */
	button {
		font-size: 0.7rem;
		font-weight: 500;
		letter-spacing: 0.26em;
		text-transform: uppercase;
		padding: 0.55em 0;
	}
</style>
