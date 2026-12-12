<script lang="ts">
	import { onMount } from 'svelte';
	import { getPlayerDiagnosticDump } from '../helpers/player-diagnostics';

	/** Queue-head "log" button: copies the player's diagnostics buffer to
	 * the clipboard. The buffer lives in localStorage, so it survives the
	 * app restart that is currently the only fix for a dead player — the
	 * postmortem of a car ride is still exportable after arriving home.
	 * Feedback swaps the label briefly and always clears its timer. */
	let feedback: string | null = $state(null);
	let feedbackTimer: ReturnType<typeof setTimeout> | null = null;

	async function copyDiagnostics(): Promise<void> {
		try {
			await navigator.clipboard.writeText(getPlayerDiagnosticDump());
			feedback = 'copied';
		} catch {
			feedback = 'failed';
		}
		if (feedbackTimer !== null) clearTimeout(feedbackTimer);
		feedbackTimer = setTimeout(() => (feedback = null), 1600);
	}

	onMount(() => () => {
		if (feedbackTimer !== null) clearTimeout(feedbackTimer);
	});
</script>

<button aria-label="Copy player diagnostics" onclick={copyDiagnostics} type="button">
	{feedback ?? 'log'}
</button>

<!-- diagnostics export: chrome, not a row — a quiet button riding the
	uniform clickable grammar (violet rest, brighter hover). The right
	padding is zero: this button is always the queue head's last child,
	so the label ends flush with the rows' badge edge below it. -->
<style>
	button {
		padding: 0.3rem 0 0.3rem 0.55rem;
		border-radius: 0.45rem;
	}
</style>
