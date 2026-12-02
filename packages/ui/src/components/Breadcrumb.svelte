<script lang="ts">
	/** One trail of resolved crumbs. Items arrive from the page with
	 *  resolved hrefs (the URL law — route builders + resolve — lives
	 *  app-side); the last crumb carries no href and renders as the page. */
	interface BreadcrumbItem {
		name: string;
		href?: string | undefined;
	}

	let { items }: { items: BreadcrumbItem[] } = $props();
</script>

<nav aria-label="Breadcrumb">
	<ul>
		{#each items as item, index (`${item.name}${index}`)}
			<li>
				{#if item.href && index < items.length - 1}
					<a href={item.href}>{item.name}</a>
				{:else if index === items.length - 1}
					<span aria-current="page">{item.name}</span>
				{:else}
					<span>{item.name}</span>
				{/if}
			</li>
		{/each}
	</ul>
</nav>

<style>
	/* One line, always: chevron separators make it read as a trail, and long
	   crumbs ellipsize instead of wrapping into a second line at mobile. The
	   first two crumbs (Home and the section term) hold their ground; the
	   path names take the pressure. The current crumb may ellipsize too — its
	   full text is the masthead directly below. The trail always opens a
	   page, right under the chrome: its page-top beat is air-in-box
	   (padding) — it can't collapse through main, and the stack's owl never
	   fires on a first visible child. */
	nav[aria-label='Breadcrumb'] {
		padding-top: 1.8rem;
	}

	nav[aria-label='Breadcrumb'] ul {
		list-style: none;
		display: flex;
		align-items: baseline;
		padding: 0;
		margin: 0;
		font-size: 0.72rem;
		font-weight: 500;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--dim);
	}

	nav[aria-label='Breadcrumb'] li {
		display: flex;
		align-items: baseline;
		min-width: 0;
	}

	nav[aria-label='Breadcrumb'] li:first-child,
	nav[aria-label='Breadcrumb'] li:nth-child(2) {
		min-width: max-content;
	}

	nav[aria-label='Breadcrumb'] li:not(:first-child)::before {
		content: '›';
		flex: none;
		margin-inline: 0.85rem;
	}

	nav[aria-label='Breadcrumb'] a,
	nav[aria-label='Breadcrumb'] span {
		display: block;
		min-width: 0;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	/* the a holds no rest color of its own: crumbs are clickable and ride
	   mothwing's uniform violet at rest, brighter-violet on hover */
	nav[aria-label='Breadcrumb'] [aria-current='page'] {
		color: var(--ink);
	}
</style>
