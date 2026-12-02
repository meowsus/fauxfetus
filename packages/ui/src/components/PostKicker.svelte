<script lang="ts">
	import { formatDateLong } from '../helpers/format';

	// The context line above a content masthead with a parent index: the
	// parent link left, the full publication date right. (Detail pages
	// without a parent carry credits and downloads in the byline instead.)
	// The href arrives base-resolved from the page (resolve(...)-wrapped);
	// URL law lives app-side.
	interface Props {
		date: string;
		href: string;
		label: string;
	}

	let { date, href, label }: Props = $props();
</script>

<div class="kicker tnum">
	<a class="cap dim" {href}>{label}</a>
	<div class="right">
		<time class="cap dim" datetime={date}>{formatDateLong(date)}</time>
	</div>
</div>

<style>
	/* context line above a content masthead: parent link left, the full
	   publication date right; dates never break onto a second line. Its
	   incoming beat rides the page stack (--stack-gap) — it follows the
	   breadcrumb trail only, and the trail owns the page-top air. */
	.kicker {
		--stack-gap: 3.2rem;
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		flex-wrap: wrap;
		row-gap: 0.5rem;
	}

	.kicker .right {
		display: flex;
		gap: 1.4rem;
		align-items: baseline;
		margin-left: auto;
	}

	.kicker .right .cap {
		white-space: nowrap;
		padding-block: 0.35em;
	}

	@media (min-width: 48em) {
		.kicker {
			--stack-gap: 4.2rem;
		}
	}

	@media (min-width: 64em) {
		.kicker {
			--stack-gap: 5.5rem;
		}
	}
</style>
