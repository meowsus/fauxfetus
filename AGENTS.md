# fauxfetus — agent instructions

**fauxfetus**: static music catalog site for an independent label. SvelteKit (Svelte 5) + `@sveltejs/adapter-static`, fully prerendered, built to `./build/` and rsynced to the server — **no runtime server for the site**. Only server-side code: the PHP album-zip sidecar in `server/dl/` (rsynced separately; see below). Artists, own albums, and first-class compilations/splits come from JSON generated from `static/audio/` at build time (`catalog.json` = `{artists, compilations}`; comp/split releases live only under `compilations` and are artist-anonymous); homepage "what's new" comes from `content/news/*.md`.

## ⚠️ MANDATORY: post-task verification

After ANY code change, run all three; fix and repeat until clean. The task is not done until all pass:

```sh
pnpm check   # svelte-check + tsc, every tsconfig project (warnings fail)
pnpm lint    # prettier check + eslint (--max-warnings 0)
pnpm format  # prettier auto-fix
```

`pnpm build` is slow (30s+): run it only for SSR/prerender changes, additions/modifications referencing `window`/browser APIs, SvelteKit config/adapter changes, or pre-deploy. Routine changes: `pnpm check` is enough.

## Map

- `src/lib/helpers/catalog.ts`, `news.ts` — **SERVER-ONLY** (Node imports; never client-side; app-only helpers stay in `src/lib/helpers/` — shared UI helpers moved to `packages/ui/src/helpers/`). `readCatalog()` = memoized `static/data/catalog.json` reads — always use it for catalog data. `readNews()` = parse `content/news/*.md`, loud-fail on unknown slugs.
- `src/routes/compilations/` — first-class comp/split pages (`[compSlug]` release + `[compSlug]/[trackSlug]` track). Comp/split URLs are artist-anonymous (`/compilations/{slug}[/{trackSlug}]`); own releases stay `/artists/…`. Raw path builders live in `src/lib/helpers/paths.ts` (`trackPath` / `releasePath` / `albumPath`; zip links in `downloads.ts`) — pages wrap them in `resolve()` / `asset()`. Artist pages list first-class releases under a separate "Appears on" section driven by `appearsOn`.
- `packages/data-validator` — walks `static/audio/` (`*.mp3` case-insensitive; `_RETIRED/`/`_DAMAGED/` skipped), ffmpeg decode gate, `findUnaccountedAudio()` completeness sweep (unaccounted audio-shaped file = fatal).
- `packages/data-generator` — depends on validator (validator never imports generator). `DataGenerator.create()` validates-or-throws; `run()` writes `static/data/*.json` (catalog, tracks, search-index, track-metadata, recommendations) + `.audio-manifest.json` (stat-only freshness snapshot; pruned from build, never ships) + `.loudness-cache.json` (stat-keyed ebur128 measurements). Generation also runs the loudness sweep (`Loudness.ts`: ffmpeg ebur128 per not-yet-cached file under a bounded pool) and writes a per-track `gain` in dB (≤ 0) for tracks above `LOUDNESS_CEILING_LUFS` (−14; attenuation-only, applied at play time via gapless-5 per-source gain). Missing manifest reads as drift (fresh checkouts self-heal with a full generate). **Changing the ceiling constant needs a manual full `pnpm data:generate` — `--if-stale` keys on audio stats only.** Catalog = `{artists, compilations}` (comp/split records carry full performer track lists); search-index = nested artist + first-class compilation nodes (comp entries carry `kind` + the comp-placement flag on performer tracks; the client reader tolerates the legacy flat shape until the version-keyed service-worker precache rotates).
- `scripts/data/generate.ts` / `validate.ts` — thin CLI shims (READ_PATH/WRITE_PATH, instantiate, `run()`, `process.exit()`). generate takes `--if-stale` (Freshness gate: fresh → no-op, drifted → full generate); validate is a diagnostic, never chained into shipping. The expensive ffmpeg decode lives only in generate.
- `scripts/lint/disable-gate.mjs` — suppression ratchet (BASELINE; see Suppression lanes). `scripts/lib/preflight.sh` = check + lint + suppression gate + knip + if-stale data gate. `scripts/lib/ship.sh` = build + 404 patch + prune (`_DAMAGED`, manifest, loudness-cache) + rsync ×2. `deploy.sh` = preflight + ship (no git state). `release.sh` = gates (arg · clean tree ≠ CHANGELOG.md · CHANGELOG updated) + preflight + git chores + ship. A failed preflight leaves no git state behind.
- `scripts/build/patch-404-fallback.mjs` — idempotent `build/404.html` title + `<noscript>` patch.
- `packages/ui` (`@fauxfetus/ui`) — canonical component library; every UI component lives here (`src/components/`, incl. Player context + radio/media-session/diagnostics helpers), imported via **named exports only** from `'@fauxfetus/ui'` (no barrel default). Mothwing tokens/reset/voices CSS = `src/css/mothwing.css`, imported by `src/app.css`. Storybook lives at root (`.storybook/`, `pnpm storybook` dev / `pnpm build-storybook`; stories = `*.stories.svelte` next to components, catalog fixtures served via `staticDirs`).
- `src/lib/components/` is gone — never recreate it; new components go into `packages/ui`.
- `server/dl/` — PHP zip sidecar. `static/fonts/` — self-hosted woff2 (preloaded in `app.html`). `src/service-worker/index.ts` — PWA service worker. `knip.ts` — dead-code gate config.

## Constraints

- **Static-only**: no API routes needing a server; all pages prerendered; `trailingSlash = 'always'` (routes end with `/`).
- **Svelte 5 runes**: `$state` / `$derived` / `$effect`, `$bindable` for two-way props; never legacy `$:` syntax.
- **Player state**: Svelte context (`createContext` / `setPlayerContext` / `getPlayerContext`), `PlayerState` in `packages/ui/src/context/player.ts`; never a global store.
- Route params camelCase: `artistSlug`, `albumSlug`, `compSlug`, `trackSlug`.
- **Real data is law**: never hardcode counts, durations, or catalog slices; compute from the real catalog/news data.
- **News posts**: follow the contract below; quote numeric-looking slugs in YAML.
- PWA: the service worker must never intercept `/dl`.
- **No test framework**: don't add one without explicit direction.

## Design system — Mothwing

- **Plain hand-written CSS only** — no Tailwind, daisyUI, utility framework, or CSS tooling. Ever.
- Semantic-first: element/attribute selectors (`nav[aria-label='Main']`, `ol.groups`) + small scoped `<style>` blocks; global classes only for cross-component voices (`.cap`, `.tnum`, `.vh`, the trailing-fact voices `.count`/`.kind`).
- Tokens in `packages/ui/src/css/mothwing.css` (re-exported via `src/app.css`): `--bg`, `--ink`, `--dim`, `--violet`, `--acid` (interaction color + data-true tags only — never decoration), `--hair`; page shell 36/44/72rem columns.
- **Layout owns spacing** (marginless components): `main` is the page stack (`class="stack"` in `+layout.svelte`); the owl rule in mothwing (`.stack > :not(script) + :not(script)` → `margin-block-start: var(--stack-gap, var(--beat))`) spaces children at the context beat. Components never carry outer margins — a child retunes its OWN incoming beat via `--stack-gap`, never its own margin. Beat scale: `--rh` 0.8 / `--rh-1` 1.6 / `--beat-list` 2.2 / `--beat-aside` 3.2 / `--beat-tight` 4.5 / `--beat` 5 (6.5 @48em / 7.5 @64em) / `--beat-foot` 6 / `--beat-deep` 7 (8 / 12). Page-local grammar (main beat, `main + footer` closing pause, homepage `.news` deep beat, `.prose`, `.endcap`) lives in `src/app.css`. Storybook: `layout: 'fullscreen'` + the global `PageStack` decorator so stories ride the prod shell's `main`.
- A11y baked in: ≥16px body + inputs, 44px-class link padding, safe-area insets, tabular figures, `text-wrap: balance` on display lines.
- Visual verify: `pnpm shot [topic] [--build] [urls...]` (scripts/shot.sh) — builds when stale or missing, owns the preview lifecycle, and screenshots the home/news/first catalog pages (pass URLs to override) at 390/800/1440 into `.ffshots/<topic>/` (gitignored — local verification artifacts, never committed or shipped). The script exists because this flow keeps failing silently: `vite preview` snapshots its immutable-asset map at boot, so after a rebuild the old server serves fresh HTML referencing chunks it then 404s (page looks up, assets 404 — kill it); `pgrep -f 'vite preview'` never matches vite's real cmdline (`vite.js preview...`), so pattern-based restarts are silent no-ops — always kill by the exact PID from `ss -tlnp`. The script probes the served chunk, restarts on a miss, and then headless-shoots with `firefox -headless --no-remote --profile $HOME/ffprof` (profiles must be a visible non-dot `$HOME` path; `--screenshot` targets must be absolute — dot-prefixed paths outside `$HOME` fail silently). For interactive verification (radio seeding, diag dumps), the BiDi driver's contract: one active Firefox session max, and it must always reach `session.end` — never pipe driver stdout through truncating filters (`head`/`grep -A`): SIGPIPE kills node before cleanup and leaks the session.
  ⚠️ BiDi gotcha: verifying against a preview server started before a rebuild keeps running the OLD build with zero errors — a previous session's service worker registered on the site origin serves its stale precache. Purge registrations + caches **on the site origin** (not `about:blank`), then re-navigate, before trusting any verification of new code. To fake a background transition in-page: `Object.defineProperty(document, 'visibilityState', {get: () => 'hidden'})` + `document.dispatchEvent(new Event('visibilitychange'))` — the handler reads the override.

## Code conventions

- Components: `<script lang="ts">` + scoped plain `<style>`; tokens via `--var()`.
- Inside `src/`: `#lib/*` subpath imports (package.json `imports`) — never `$lib`, no barrel re-exports. Relative imports are `.js`-suffixed (`./foo.js` targets `foo.ts`).
- In `packages/` and `scripts/`: relative imports are extensionless (`./Freshness`) — consumed as raw TS by bundlers/tsx. Do not homogenize across the boundary.
- Static files via `asset()` from `$app/paths` (typed routes reject `resolve()` for non-route paths); internal navigation via `resolve()`.
- Types `Artist` / `Album` / `Track`… come from `@fauxfetus/data-generator`.
- Prettier auto-formats (tabs, single quotes, 100 cols; svelte + organize-imports plugins; markdown + CSS too) — `pnpm format` fixes everything.

## Suppression lanes — fix, don't suppress

- `@ts-ignore` / `@ts-nocheck` are banned; `@ts-expect-error` only with a real 20+ char description.
- Every `eslint-disable` carries an inline `-- reason`; unused directives fail lint.
- **Warnings are failures**: lint runs `--max-warnings 0`, svelte-check `--fail-on-warnings`.
- **Ratchet**: `scripts/lint/disable-gate.mjs` counts `eslint-disable*` directives, `@ts-expect-error`, and `svelte-ignore` comments across `src/`, `packages/`, `scripts/`, root code files vs `BASELINE`, failing in both directions. New suppression → fix the code; if genuinely unavoidable, propose a BASELINE bump (user-approval). Removed suppression → propose lowering BASELINE.
- **Current budget 5/5 — do not "fix" these away** (documented suppression-for-life):
  - `src/app.d.ts` — file-scoped `no-explicit-any`: ambient `@regosen/gapless-5` declaration mirrors the lib's genuinely any-typed API.
  - `packages/ui/src/components/JsonLd.svelte` + `src/routes/news/[slug]/+page.svelte` — `svelte/no-at-html-tags`: intentional `{@html}` JSON-LD emission (server-built, URL-validated).
  - `src/routes/+layout.svelte` — `no-unsafe-call`: svelte-eslint-parser typed-resolve false positive.
  - `packages/ui/src/components/Player/index.svelte` — `svelte/no-inline-styles` range: live progress percentage feeds the plate gradient via `--p`.
- **User-approval lane**: never edit `eslint.config.js`, `scripts/lint/*`, the lint script, `BASELINE`, or knip's policy — propose in prose; owner applies.

## Svelte gates — write code that passes them

- `svelte/valid-compile`: every compiler warning — all `a11y_*` codes plus reactive/SSR correctness — is a lint error. In-template `<!-- svelte-ignore a11y_* -->` counts against the ratchet.
- No top-level `window`/`document` (breaks prerender/SSR).
- `block-lang`: `script lang="ts"`; style blocks with no lang (plain CSS).
- No `{@const}` (use `{const}`), no `{@debug}`/inspect, no inline styles, no `target="_blank"`, buttons need `type`.
- `sort-attributes` (stable, spread-safe order); `max-lines-per-block`: script ≤400, style ≤400, template ≤200 (blank/comment-exempt; Player is near the script cap).
- `no-unused-class-name`: allowlist derived from `app.css` at config load (covers the template/CSS boundary knip can't see).

## knip (dead code)

- Fix over ignore: unused export → delete or un-export; unused dependency → remove; orphan file → delete. `ignore` entries only when semantically justified, with a trailing comment saying why.
- Blind spot: knip follows imports through Svelte templates but can't flag an orphaned `.svelte` file — when deleting a component, delete or re-point its callers.

## Album-zip sidecar (server/dl/)

- `GET /dl/{artistSlug}/{albumSlug}/` (?a=&b=) and `GET /dl/{compSlug}/` (?c=): validates the selection against the deployed `data/catalog.json` (shape `{artists, compilations}`; comp/split releases only under `compilations`) → cache hit: `302` to `/dl/cache/…zip`; miss: ZipArchive (STORE), atomic rename, prune superseded, `302`.
- Cache names: `{artistSlug}--{albumSlug}--{vhash}.zip` for own albums, `c--{compSlug}--{vhash}.zip` for comp/splits — the content version hash means new content = new URL (no stale browser/proxy caches). Prune is per-prefix; artist-qualified comp zips from the old model survive in prod cache/ as orphans (safe to `rm` by hand).
- **No user input reaches the filesystem**: GET params only select a release; every path comes from `catalog.json`, re-validated server-side.
- `ship.sh` rsyncs `server/dl/` excluding `cache/`; the site rsync `--exclude '/dl/'` so the sidecar + generated zips survive `--delete`.
- Frontend links: `albumZipPath()` / `compilationZipPath()` in `src/lib/helpers/downloads.ts` (browser-safe) wrapped in `asset()`. Downloads 404 on local dev/preview by design.

## News pipeline (content/news/)

- `content/news/YYYY-MM-DD-<slug>.md` — filename is both the date and the permalink. Frontmatter: `title` (required), optional `music`: `[{ artist, albums? }]` — `albums` slugs may name the artist's own albums or (release fallback) any first-class comp/split release.
- `music` entries render on the homepage "Recently added" list (dedupe keeps the newest mention).
- **Strict frontmatter**: unknown keys rejected; an entry must set exactly one of `artist` or `releases`; a first-class release slug under `albums` fails the build (it belongs in `releases`); quote numeric-looking slugs (`albums: ['060503']` / `releases: ['060503']`) or YAML strips the leading zero.
- `readNews()` resolves every `music` slug + hand-typed `/artists/…` and `/compilations/…` prose links against `catalog.json` at build time; unknown slug = loud build failure. Comp/split mentions render linking the first-class release at `/compilations/`.
- `RECENT_POST_CAP` (news.ts) caps the homepage teaser; `/news/feed.xml/` is an RSS 2.0 feed of every post.

## Human-only lanes — never do these

- **Never run `pnpm deploy` / `pnpm release`** (they ship to prod). Build + verify, then hand off.
- **Never edit `CHANGELOG.md`** — not even `# Unreleased` drafts. Propose release-note lines in prose; the narrative is written in the owner's voice.
- Never edit lint config / `BASELINE` / knip policy (see Suppression lanes).

## Commands

| Command              | Purpose                                                                      | Allowed?             |
| -------------------- | ---------------------------------------------------------------------------- | -------------------- |
| `pnpm dev`           | Start dev server                                                             | No                   |
| `pnpm build`         | Production build to `./build/` (rarely needed; see verification)             | Yes                  |
| `pnpm preview`       | Preview production build locally                                             | Yes                  |
| `pnpm check`         | Type-check (svelte-check + tsc, every tsconfig project)                      | After every change   |
| `pnpm lint`          | Prettier check + ESLint                                                      | After every change   |
| `pnpm knip`          | Dead-code audit (unused files/exports/dependencies)                          | After every change   |
| `pnpm format`        | Format all files with Prettier                                               | After every change   |
| `pnpm data:generate` | Regenerate catalog/tracks JSON from audio (`--if-stale` gate)                | After changing audio |
| `pnpm data:measure`  | Read-only loudness sweep + ceiling checkpoint report (writes only the cache) | Yes                  |
| `pnpm data:validate` | Read-only diagnostic (validate + ffmpeg decode)                              | Yes                  |
| `pnpm deploy`        | Preflight + ship to server                                                   | No, never            |
| `pnpm release`       | Gates + preflight + version/commit/tag/push + ship                           | No, never            |

## Common tasks

- **New route**: `src/routes/<path>/+page.svelte` + `+page.server.ts`; URL params in `[paramName]` dirs (camelCase); data via `readCatalog()`; then mandatory verification.
- **New component**: `packages/ui/src/components/<Name>.svelte` (or `<Name>/index.svelte` for multi-file), exported from the `@fauxfetus/ui` barrel (named only); add a `.stories.svelte` alongside whenever it has renderable states; import where used via `import { Name } from '@fauxfetus/ui'`; then mandatory verification.

## Context7 — docs lookup before library code

Before writing/editing any code using Svelte, SvelteKit, or any library/CLI/SDK API — even if you think you know it (Svelte 5 runes especially, training data is stale):

1. `npx ctx7@latest library <Official Name> "<query>"` — official name with punctuation ("Next.js", "Three.js"); the query is the user's full question.
2. `npx ctx7@latest docs <libraryId> "<query>"` — ID must be `/org/project` form; call `library` first unless the user provided the ID directly.

Max 3 commands per question; never silently fall back to training data; on quota error tell the user (`npx ctx7@latest login` or `CONTEXT7_API_KEY`). Skip for: refactors without API changes, no-library scripts, business-logic debugging, code review.
