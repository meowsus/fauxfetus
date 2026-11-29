<script lang="ts">
	import '../app.css';
	import Navbar from '#lib/components/Navbar/index.svelte';
	import UpdateNotification from '#lib/components/UpdateNotification.svelte';
	import Footer from '#lib/components/Footer/index.svelte';
	import Player from '#lib/components/Player/index.svelte';

	import {
		setPlayerContext,
		setPlayerActions,
		type PlayerState,
		defaultPlayerActions
	} from '#lib/context/player.js';
	import { writable } from 'svelte/store';

	const playerStore = writable<PlayerState>({
		allTracks: [],
		currentTrackIndex: null,
		isLoading: false,
		isPlaying: false,
		isRadio: false,
		playlist: []
	});

	const playerActionsStore = writable(defaultPlayerActions);

	setPlayerContext(playerStore);
	setPlayerActions(playerActionsStore);

	let { children } = $props();
</script>

<svelte:head>
	<link href="/icons/favicon.svg" rel="icon" type="image/svg+xml" />
	<link href="/icons/icon-32x32.png" rel="icon" sizes="32x32" type="image/png" />

	<title>Faux Fetus</title>
	<meta
		name="description"
		content="A collection of experimental music you never heard of or even want to listen to made by people you don't care about."
	/>
	<meta content="Faux Fetus" property="og:site_name" />
</svelte:head>

<a class="skip-link" href="#main">Skip to content</a>

<Navbar />

<main id="main" tabindex="-1">
	<!-- eslint-disable-next-line @typescript-eslint/no-unsafe-call -- svelte-eslint-parser typed-resolve false positive; children is a Snippet -->
	{@render children()}
</main>

<Footer />

<!-- Global player engine + pill: renders nothing until a track plays;
	owns the Gapless5 instance and replaces the layout's no-op actions -->
<Player />

<UpdateNotification />
