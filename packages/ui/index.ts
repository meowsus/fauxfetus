// Canonical component-library barrel. The app and the Storybook workbench
// both import through this surface only: ported components, the shared
// player context, and the placement-aware path builders.
// Shared display voices (dates, track numbers, letter bins) live beside the
// components: route loads shape data, but presentation shaping stays here.
export { default as ArchiveList } from './src/components/ArchiveList.svelte';
export { default as Breadcrumb } from './src/components/Breadcrumb.svelte';
export { default as CountLine } from './src/components/CountLine.svelte';
export { default as DownloadLink } from './src/components/DownloadLink.svelte';
export { default as Footer } from './src/components/Footer/index.svelte';
export { default as InstallAppButton } from './src/components/Footer/InstallAppButton.svelte';
export { default as Hero } from './src/components/Hero.svelte';
export { default as JsonLd } from './src/components/JsonLd.svelte';
export { default as Ledger } from './src/components/Ledger.svelte';
export { default as Masthead } from './src/components/Masthead.svelte';
export { default as MetadataTable } from './src/components/MetadataTable.svelte';
export { default as Navbar } from './src/components/Navbar/index.svelte';
export { default as NewsLedger } from './src/components/NewsLedger.svelte';
export { default as NewsTeaser } from './src/components/NewsTeaser.svelte';
export { default as NowPlaying } from './src/components/NowPlaying.svelte';
export { default as Player } from './src/components/Player/index.svelte';
export { default as PlayerDiagButton } from './src/components/PlayerDiagButton.svelte';
export { default as RelatedArtistList } from './src/components/RelatedArtistList.svelte';
export { default as ReleaseByline } from './src/components/ReleaseByline.svelte';
export { default as Search } from './src/components/Search.svelte';
export { default as Section } from './src/components/Section.svelte';
export { default as SkipLink } from './src/components/SkipLink.svelte';
export { default as TrackList } from './src/components/TrackList.svelte';
export { default as TrackRow } from './src/components/TrackRow.svelte';
export { default as UpdateNotification } from './src/components/UpdateNotification.svelte';
export {
	defaultPlayerActions,
	getPlayerActions,
	getPlayerContext,
	setPlayerActions,
	setPlayerContext,
	type PlayerActions,
	type PlayerState
} from './src/context/player';
export {
	formatDateLong,
	formatDateMonthDay,
	formatDateShort,
	formatTrackNumber
} from './src/helpers/format';
export { letterAnchor, letterFor } from './src/helpers/letters';
export {
	updateMediaSessionMetadata,
	updateMediaSessionPlaybackState
} from './src/helpers/media-session';
export {
	getPlayerDiagnosticDump,
	logPlayerEvent,
	type PlayerDiagData,
	type PlayerDiagEvent
} from './src/helpers/player-diagnostics';
export { RADIO_PLAYLIST_SIZE, sampleRadioPlaylist, shuffle, startRadio } from './src/helpers/radio';
