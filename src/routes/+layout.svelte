<script lang="ts">
	import '../app.css';
	import { resolve, asset } from '$app/paths';
	import { page, updated } from '$app/state';
	import {
		SkipLink,
		Navbar,
		Footer,
		Player,
		UpdateNotification,
		setPlayerContext,
		setPlayerActions,
		defaultPlayerActions,
		type PlayerState
	} from '@fauxfetus/ui';
	import { searchEntryPath, trackPath } from '#lib/helpers/paths.js';
	import type { SearchIndexEntry, Track } from '@fauxfetus/data-generator';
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

	// URL law + kit state live app-side; the presentational layout chrome
	// takes ready hrefs, counts and closures from packages/ui components.
	const navItems = $derived([
		{ href: resolve('artists/'), label: `Artists (${page.data['artistCount']})` },
		{ href: resolve('compilations/'), label: `Compilations (${page.data['compilationCount']})` },
		{ href: resolve('news/'), label: `News (${page.data['newsCount']})` }
	]);

	$effect(() => {
		// Check once at mount: Kit's own automatic checks (data responses,
		// focus/visibility changes and the version poll) plus the interval
		// below leave a fresh visit after a deploy waiting on the next tick
		// before the pill can appear — the immediate check closes that gap.
		void updated.check();

		// Periodically check for updates (every 30 minutes) so long-running
		// PWAs discover new versions.
		const interval = setInterval(
			() => {
				void updated.check();
			},
			30 * 60 * 1000
		);

		return () => {
			clearInterval(interval);
		};
	});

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

<SkipLink />

<Navbar
	items={navItems}
	markHref={resolve('/')}
	markSrc={asset('icons/mark.svg')}
	showMark={page.url.pathname !== '/'}
	toSearchHref={(entry: SearchIndexEntry) => resolve(searchEntryPath(entry))}
/>

<main class="stack" id="main" tabindex="-1">
	<!-- eslint-disable-next-line @typescript-eslint/no-unsafe-call -- svelte-eslint-parser typed-resolve false positive; children is a Snippet -->
	{@render children()}
</main>

<Footer sitemapHref={resolve('sitemap.xml')} />

<!-- Global player engine + pill: renders nothing until a track plays;
	owns the Gapless5 instance and replaces the layout's no-op actions -->
<Player toHref={(track: Track) => resolve(trackPath(track))} />

<UpdateNotification pending={updated.current} />
