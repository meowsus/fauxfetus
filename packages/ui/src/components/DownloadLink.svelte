<script lang="ts">
	// The download affordance, wearing the interaction color: `zip` rides
	// the release byline (the server-only /dl/ sidecar builds and names
	// the archive); `mp3` is the track's direct audio file, which keeps
	// its file name via the download attribute. The href is the RESOLVED,
	// base-bridged link built by the app-side helpers (downloads.ts) —
	// passed verbatim; placement law lives app-side.
	interface Props {
		/** mp3 downloads keep their file name; zip names itself server-side. */
		filename?: string;
		href: string;
		kind: 'mp3' | 'zip';
	}

	let { filename, href, kind }: Props = $props();
</script>

<!-- SvelteKit's crawler skips rel="external" links, silencing the [404]
	GET build spam produced by the server-only sidecar (which 404s during
	prerender). -->
<a
	class="dl"
	download={kind === 'mp3' ? (filename ?? true) : true}
	{href}
	rel={kind === 'zip' ? 'nofollow external' : 'nofollow'}
>
	download {kind} ↓
</a>

<style>
	/* download affordances wear the interaction color — violet at rest
	   like every link (declared here so the .dl voice stays self-owned;
	   .byline a.dl in mothwing only sizes it), brightening on hover */
	a.dl {
		color: var(--violet);
	}

	a.dl:hover {
		color: var(--violet-hi);
	}
</style>
