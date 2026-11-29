# ⚠️ MANDATORY: Post-Task Verification

**After completing any code change, you MUST run the following commands before considering the task done:**

```sh
pnpm check
pnpm lint
pnpm format
```

- **`pnpm check`**: catches TypeScript and Svelte type errors.
- **`pnpm lint`**: catches formatting issues and ESLint violations.
- **`pnpm format`**: auto-fixes formatting with Prettier.

**Do not run `pnpm build` after every change**: it's slow (30+ seconds) and only needed for SSR/prerender verification or pre-deploy. See the **Build Verification** section below for when it's appropriate.

If any of the three mandatory commands fails, fix the issues and re-run all three until every one passes cleanly. **Do not skip this step. Do not consider a task complete until all three pass.**

# Overview

You are working on **fauxfetus**, a static music catalog site for an independent label/collective. It's built with SvelteKit (Svelte 5) using `@sveltejs/adapter-static`. The production deploy process builds the site to `./build/` and `rsync`'s it to the server: there is **no server-side runtime for the site itself**. The only server-side code is the album-zip sidecar in `server/dl/` (PHP, excluded from the SvelteKit build and rsync'ed separately; see "Album-zip sidecar" below).

All site content (artists, albums, tracks) is generated at build time from JSON data files. The homepage also surfaces "what's new" from dated news posts in `content/news/` (see [News pipeline](#news-pipeline-contentnews)).

## Project Structure

```
fauxfetus/
├── src/
│   ├── app.css                    # Mothwing design tokens + base layer (plain CSS, no framework)
│   ├── app.html                   # HTML shell (font preloads, viewport-fit=cover, analytics)
│   ├── service-worker/index.ts    # PWA service worker
│   └── lib/
│       ├── context/
│       │   └── player.ts          # Svelte context for player state
│       ├── helpers/
│       │   ├── catalog.ts         # readCatalog(): memoized read of static/data/catalog.json (SERVER-ONLY)
│       │   ├── news.ts            # News pipeline: parse/resolve content/news/*.md (SERVER-ONLY)
│       │   ├── seo.ts             # canonical URLs, OG meta, JSON-LD builders
│       │   ├── downloads.ts       # albumZipPath() for the dl/ sidecar (browser-safe)
│       │   ├── format-date.ts     # Intl date formatters (UTC + en-US for deterministic prerender)
│       │   ├── media-session.ts   # Media Session API glue
│       │   ├── recommendations.ts # related-artist logic
│       │   ├── track-metadata.ts  # audio sidecar data for track pages
│       │   └── index.ts           # radio helpers: startRadio(), sampleRadioPlaylist()
│       └── components/
│           ├── Navbar/index.svelte  # header grid: mark, caps nav, search (search markup: Search.svelte)
│           ├── Search.svelte        # global search (client-side index, results panel)
│           ├── Footer/              # footer links + InstallAppButton (PWA install)
│           ├── Player/index.svelte  # floating pill player (own <aside>; owns fixed positioning)
│           ├── AlbumList.svelte     # artist page: that artist's albums
│           ├── ArtistList.svelte    # /artists/ index
│           ├── RelatedArtistList.svelte
│           ├── TrackList.svelte     # album tracklist (also the radio queue grammar)
│           ├── TrackRow.svelte
│           ├── Breadcrumb.svelte
│           ├── MetadataTable.svelte # track-page audio sidecar table
│           ├── JsonLd.svelte        # invisible JSON-LD script emitter
│           └── UpdateNotification.svelte  # PWA update notice (fixed pill, top)
├── src/routes/                   # (unchanged from earlier structure docs)
├── packages/data-generator/      # @fauxfetus/data-generator workspace package
│   ├── index.ts
│   └── src/
│       ├── DataGenerator.ts       # Reads audio metadata, builds catalog/tracks JSON
│       └── Freshness.ts           # stat-only manifest compare: has static/audio drifted since the last generate?
├── packages/data-validator/      # @fauxfetus/data-validator workspace package
│   ├── index.ts
│   └── src/
│       ├── ApeTag.ts              # APEv2 tag ID enum
│       ├── Validator.ts           # Validator class (mirrors DataGenerator shape) + static validate(tuples)
│       ├── decode.ts              # ffmpeg decode sweep: fatal-exit gate + frame-damage warnings (bounded pool)
│       ├── types.ts               # Shared PathMetadataTuple
│       └── walk.ts                # readAudioMetadata(): klaw walker (*.mp3, case-insensitive) + findUnaccountedAudio(): completeness sweep
├── scripts/
│   ├── lint/
│   │   └── disable-gate.mjs      # suppression-count ratchet (BASELINE, both directions)
│   ├── build/                     # post-build steps
│   │   └── patch-404-fallback.mjs #   patches build/404.html (title + <noscript> content, idempotent)
│   ├── data/generate.ts           # pnpm data:generate: DataGenerator (--if-stale: Freshness gate first)
│   ├── data/validate.ts           # pnpm data:validate: Validator report (+ ffmpeg decode), diagnostic only
│   ├── lib/preflight.sh           # shared stage: check + lint + suppression gate + if-stale data gate
│   ├── lib/ship.sh                # shared stage: build + prune (_DAMAGED, manifest) + rsync ×2
│   ├── deploy.sh                  # pnpm deploy = preflight + ship (test in prod; no git state)
│   └── release.sh                 # pnpm release <type> = gates + preflight + git chores + ship
├── server/
│   └── dl/                        # Album-zip sidecar (PHP) → fauxfetus.net/dl/
│       ├── index.php              #   Lazy zip generation; 302 to static cache file
│       ├── .htaccess              #   No indexes; /dl/{artistSlug}/{albumSlug}/ → index.php
│       └── cache/.htaccess        #   dl/cache/ exists only on the server (rsync-excluded)
├── static/
│   ├── audio/                     # Source MP3 files (input to generator; _RETIRED/ + _DAMAGED/ skipped by the walk)
│   ├── data/                      # Generated: catalog, tracks, search-index, track-metadata, recommendations + .audio-manifest.json (freshness sidecar, CLI-only)
│   ├── fonts/                     # Self-hosted woff2: Instrument Serif + Space Grotesk (latin)
│   └── icons/                     # PWA icons (dark tiles), mark.svg (header), favicon.svg (theme-aware)
├── content/
│   └── news/                      # Dated news posts: YYYY-MM-DD-<slug>.md (title + music frontmatter)
├── knip.ts                       # dead-code gate config (knip; see "Dead code" in Code Style)
└── package.json                   # pnpm monorepo
```

## Data Flow

1. `pnpm data:validate` → runs `scripts/data/validate.ts` (standalone diagnostic — never chained into deploy/release; shipping flows use the freshness gate instead) → `Validator` (in `@fauxfetus/data-validator`) walks `static/audio/`, parses metadata, and returns a `ValidationSummary` (collecting all errors, no throw-on-first); it also runs a full ffmpeg decode pass on every file — a non-zero ffmpeg exit gates the build, while recoverable frame damage (ffmpeg dropped frames, audio still plays) surfaces as non-gating warnings in the report. A completeness gate in the same pass fails the build loudly when an audio-shaped file on disk was not ingested: the walk ingests `*.mp3` matched case-insensitively (outside `_RETIRED`/`_DAMAGED`), so anything else audio-looking (`.m4a`, `.wav`, a stray `track.MP3` from before the change, …) is a fatal error naming the file — closing the silent-skip class behind the thomas-jefferson catalog gap (2026-11-28)
2. `pnpm data:generate` → runs `scripts/data/generate.ts` → `DataGenerator.create()` (in `@fauxfetus/data-generator`) calls `Validator.readAndValidate()` from `@fauxfetus/data-validator` as a constructor-time prerequisite. If any audio file is invalid, the full failure report is printed and an error is thrown; the generator object is never returned, so `run()` cannot be called. If validation passes, `run()` builds the catalog and writes JSON with no further validation, then appends the freshness manifest.
3. Outputs `static/data/catalog.json`, `static/data/tracks.json`, and the remaining sidecars (search-index, track-metadata, recommendations, plus the `.audio-manifest.json` freshness sidecar — a timestamp-free, stat-only snapshot of the ingested audio; byte-identical for identical corpora, and pruned from the build before rsync so it never ships)
4. At build time, `+page.server.ts` load functions call `readCatalog()` which reads `static/data/catalog.json`
5. At build time, news load functions call `readNews()` which parses `content/news/*.md` and resolves every frontmatter `music` slug (`+` prose catalog links) against `catalog.json`; the build fails loudly on drift
6. `adapter-static` prerenders all pages: no runtime server. A post-build step (`scripts/build/patch-404-fallback.mjs`) patches `build/404.html` with a `<title>` + `<noscript>` fallback; it matches the viewport meta structurally so attribute changes (e.g. `viewport-fit=cover`) don't break it.

## Pipeline map

Expensive gates run where they belong, and only there. The ffmpeg decode sweep belongs to `data:generate` — the audio-change command. `deploy` and `release` pay only for a staleness check (stat-only manifest compare via `Freshness`), and every stage runs at most once per invocation: `release` calls `scripts/lib/ship.sh` directly instead of chaining `deploy.sh`.

```text
release <type> ─┬─ gates       release.sh only: arg · clean tree (≠ CHANGELOG.md) · CHANGELOG updated
                ├─ preflight ─┬─ check + lint                    (scripts/lib/preflight.sh)
                │             ├─ disable-gate (suppression budget ratchet)
                │             ├─ knip (dead code: unused files/exports/deps)
                │             └─ data:generate --if-stale
                │                 ├─ catalog fresh → print "up to date" — zero ffmpeg
                │                 └─ audio drifted  → print drift → full generate (validate + write + manifest)
                ├─ git chores  version · commit · repull · tag · push   (everything fallible already passed)
                │               a failed preflight leaves NO git state behind
                └─ ship ─┬─ build + 404 patch + prune _DAMAGED/.audio-manifest.json  (scripts/lib/ship.sh)
                         └─ rsync ×2 (site --exclude '/dl/' + dl/ sidecar --exclude 'cache/')

deploy ─────────── preflight + ship   (test in prod; no git state touched)
build ──────────── vite build + 404 patch
preview ────────── build + vite preview (always a fresh build)
data:generate ──── full validation + write + manifest (run this after changing audio)
data:validate ──── read-only diagnostic (never chained into anything)
```

A missing manifest reads as drift (fresh checkouts self-heal with a full generate); so does any audio-shaped non-mp3 in the corpus, which routes the walker's loud completeness gate into view.

## Design system — Mothwing

The visual design is **Mothwing**: near-black + violet, large Instrument Serif display type, Space Grotesk body, tracked-caps labels. The design is **plain hand-written CSS** — there is **no Tailwind, no daisyUI, no utility-class framework, no CSS tooling** (deliberately removed in the semantic-foundation phase, commit `822eda7`).

- **Markup is semantic-first**: components are styled via element/attribute selectors (`nav[aria-label='Main']`, `form[role='search']`, `ol.groups`) and small scoped `<style>` blocks per component, plus a tiny global utility voice in `src/app.css` (`.cap`, `.tnum`, `.vh`).
- **Tokens live in `src/app.css`**: `--bg #0e0f13`, `--ink #ece9f4`, `--dim #85819a`, `--violet` (links/focus), `--acid #c8f449` (interaction color + data-true tags only), `--hair` (hairlines), plus the page-shell (36/44/72rem column) and fonts.
- **Acid discipline**: `--acid` is an interaction color and a data-true tag, never decoration.
- **Real data is law**: fabricated numbers (counts, durations, catalog slices) never get hardcoded; the real catalog.json/news data decides (e.g. real track counts in the ledger, player times live from the audio element, counts computed from catalog).
- **A11y flags baked in**: ≥16px body + search input (iOS focus-zoom), 44px-class padding on nav/footer links, `viewport-fit=cover` + `env(safe-area-inset-*)` offsets, tabular figures for all number columns, `text-wrap: balance` on display lines.
- **Fonts are self-hosted** (`static/fonts/*.woff2`, latin subsets; Space Grotesk is one variable file spanning wght 300–500), preloaded in `app.html`.
- **Verify visually** with `pnpm build` + `pnpm preview` + headless Firefox screenshots at 390/800/1440.

**Package dependency direction:** `data-generator` depends on `validator`. `validator` knows nothing about `data-generator`. This matches the natural relationship: "the audio directory has this contract" is a validator concern; "given valid audio, build a navigable catalog" is a generator concern.

**CLI script shape:** both `scripts/data/generate.ts` and `scripts/data/validate.ts` are thin shims: they define `READ_PATH` (and `WRITE_PATH` for generate), instantiate the package's main class, and call `run()`. The only CLI concerns that live in the scripts (rather than the packages) are `process.exit()` based on the result and any output formatting that requires the exit code.

## News pipeline (content/news/)

Dated Markdown posts drive the homepage "Recently added" list and the `/news/` archive:

- **File contract**: `content/news/YYYY-MM-DD-<slug>.md`: the filename publishes the date AND the permalink (`/news/YYYY-MM-DD-<slug>/`). Frontmatter: `title` (required) and optional `music`, a list of `{ artist: <artistSlug>, albums?: [<albumSlug>] }`.
- **Non-rigid rule**: anything listed in `music` renders on the homepage "Recently added" list as a per-announcement group whose date links to the post. Bare `artist` = "new artist" item; listing `albums` = one item per album. Re-rips count too (dedupe keeps the newest mention, so superseded announcements drop out of their groups).
- **Loud-fail drift protection**: `readNews()` in `src/lib/helpers/news.ts` (SERVER-ONLY, like `catalog.ts`) resolves every `music` slug and every hand-typed `/artists/...` prose link against `catalog.json` at build time; unknown slugs fail `pnpm build` with a file-level error message.
- **Frontmatter is strict**: unknown keys are rejected (typo protection), and numeric-looking slugs must be quoted (`albums: ['060503']`) or YAML parses them as numbers and strips the leading zero.
- Homepage: the release list is unbounded (the full additions history since
  the site's reconception); teaser capped via `RECENT_POST_CAP` in `news.ts`.
  `/news/feed.xml/` is an RSS 2.0 feed of every post; header links carry
  artist/album counts from the layout load.

## Album-zip sidecar (dl/)

`fauxfetus.net/dl/` is a dependency-free PHP endpoint (see `server/README.md`):

1. `GET /dl/{artistSlug}/{albumSlug}/` validates the pair against the deployed `data/catalog.json`
2. Cache hit → `302` to `/dl/cache/{artistSlug}--{albumSlug}--{hash8}.zip` (Apache serves the static file, Range/resume included)
3. Cache miss → ZipArchive builds the zip (STORE compression), atomic rename, prune superseded versions, then 302

Invariants to keep when touching this area:

- `scripts/lib/ship.sh` (shared by `pnpm deploy` and `pnpm release`) rsyncs `server/dl/ → fauxfetus.net/dl/` excluding `cache/`; the main site rsync uses `--exclude '/dl/'` so the sidecar + generated zips survive `--delete`.
- Cache file names embed a version hash (audio size+mtime ⊕ catalog md5); new content ⇒ new URL ⇒ no stale browser/proxy caches. Superseded versions are pruned at generation time.
- No user input reaches the filesystem: GET params only select an album; every archived path comes from `catalog.json` and is re-validated server-side.
- Frontend links: `albumZipPath()` in `src/lib/helpers/downloads.ts` (browser-safe module; `catalog.ts` has Node imports and must stay server-only) wrapped in `asset()` from `$app/paths` (typed routes reject `resolve()` with non-route paths; `asset()` is the sanctioned static-file API and passes `svelte/no-navigation-without-resolve`).
- The sidecar only exists on the deployed server: download buttons 404 on local dev/preview by design.
- The service worker must never intercept `/dl` (see its fetch-handler exclusion list).

## Constraints

- **Static-only site**: No runtime server. All pages are prerendered. Do not add API routes that need a server.
- **Svelte 5 runes**: Use `$state`, `$derived`, `$effect` (not legacy `$:` reactive syntax). Use `$bindable` for props that need two-way binding.
- **Player state**: Managed via Svelte context (`createContext` / `setPlayerContext` / `getPlayerContext`), not a global store. The state type is `PlayerState` in `src/lib/context/player.ts`.
- **Trailing slashes**: `trailingSlash = 'always'`: routes must end with `/`.
- **Slug params**: Route params use camelCase (`artistSlug`, `albumSlug`, `trackSlug`).
- **PWA**: The site is installable as a PWA. The service worker is at `src/service-worker/index.ts`. PWA icons live in `static/icons/` (optional).
- **News posts**: follow the `content/news/YYYY-MM-DD-<slug>.md` contract (see News pipeline) and quote numeric-looking slugs in YAML.
- **No test framework**: There is no test runner configured. Do not add one without explicit direction.

## Code Style

### Formatting

- See **Mandatory Post-Task Verification** at the top of this file: always run `pnpm format` (alongside `pnpm check` and `pnpm lint`) after changes.
- Config: tabs, single quotes, trailing commas off, 100 char width.
- Plugins run automatically: `prettier-plugin-svelte`, `prettier-plugin-organize-imports`.
- Markdown and CSS are formatted too (the tab/single-quote config applies).

### Conventions

- Component style: `<script lang="ts">` with TypeScript, plus a scoped `<style>` block for the component's own CSS (plain CSS — tokens come from `--var()` custom properties in `src/app.css`).
- Styling rule: prefer element/attribute selectors over added classes when the markup is already semantic (`nav[aria-label='Main']`, `ol.groups`); add global classes in `src/app.css` only for voices repeated across components (`.cap`, `.tnum`, and the shared ledger grammar). Never reintroduce a utility-CSS framework.
- Static-file references (fonts, icons, non-route paths) go through `asset()` from `$app/paths`; internal navigation goes through `resolve(`/`)
- Import specifiers: `#lib/*` subpath imports (package.json `imports`) from inside `src/` — never `$lib` (retired at the SvelteKit 3 reconception).
- Relative imports in `src/` are `.js`-suffixed: `./foo.js` targets `foo.ts`. Real-Node-ESM shape (verbatimModuleSyntax never rewrites a specifier; Node ESM requires the extension), kept free in-source by TypeScript + Vite extension-swapping to the `.ts` sources from `.ts` importers.
- Relative imports in `packages/` and `scripts/` are extensionless (`./decode`, `./Freshness`): those sources are consumed as raw TypeScript by bundlers/tsx, never emitted and node-run. Do not homogenize across the boundary.
- Data access: always go through `readCatalog()` in `src/lib/helpers/catalog.ts`, which memoizes and reads from `static/data/catalog.json`. Same for news: `readNews()`/helpers in `src/lib/helpers/news.ts` (both SERVER-ONLY: Node imports; never import them client-side).
- Type imports: `Artist`, `Album`, `Track`, etc. come from `@fauxfetus/data-generator`.

### Suppression lanes (lint stage 3)

The lint stack assumes fixes, not suppressions. Rules:

- `@ts-ignore` and `@ts-nocheck` are **banned outright** (`ban-ts-comment`); `@ts-expect-error` exists only with a real 20+ character description. Current `@ts-*` count: **0**.
- Every `eslint-disable` directive carries an inline `-- reason` naming what makes the code acceptable (and what would replace it). Unused directives fail lint (`reportUnusedDisableDirectives: 'error'`), and `pnpm lint` runs `--max-warnings 0` — warnings are half-passes, never shipped.
- The suppression **count is a ratchet**: `scripts/lint/disable-gate.mjs` (in preflight) fails when `BASELINE` is passed or no longer reached. It counts three lanes across `src/`, `packages/`, `scripts/`, and root-level code files: `eslint-disable*` directives (the line-leading and inline-after-code forms), `@ts-expect-error` usages, and `svelte-ignore` comments — the last lane went load-bearing with `svelte/valid-compile` (stage S below): an in-template `<!-- svelte-ignore a11y_* -->` is now the cheapest way to silence a compiler-warning-as-lint-finding, so it's counted and locked at zero use. New suppression = fix the code; if genuinely unavoidable, bump `BASELINE` with a reason here. Removed suppression = lower `BASELINE` to lock the win in.
- Current budget (5/5), documented suppression-for-life (upgradeable only with code changes):
  - `src/app.d.ts` — file-scoped `no-explicit-any` on the ambient `@regosen/gapless-5` declaration: a hand-maintained mirror of that library's genuinely `any`-typed public API.
  - `src/lib/components/JsonLd.svelte` and `src/routes/news/[slug]/+page.svelte` — `svelte/no-at-html-tags` on the intentional `{@html}` JSON-LD `<script>` emission (payload is server-built, URL-validated data).
  - `src/routes/+layout.svelte` — `no-unsafe-call` on the snippet render call: a svelte-eslint-parser typed-resolve false positive (single-line HTML-comment disable form is the working workaround). Re-verify on parser upgrades.
  - `src/lib/components/Player/index.svelte` — `svelte/no-inline-styles` range on the player `<aside>`: the live progress percentage feeds the plate gradient through the `--p` custom property. The `style:` directive and `element.style.setProperty` are equally flagged, and typed `attr()` percentages aren't shipped across browsers; a native `<progress>` rework was rejected as design-risky. Range-scoped (disable + matching `eslint-enable` sibling) so the rest of the file still enforces the rule; only the disable line counts against the budget.
- Lint config (`eslint.config.js`, `scripts/lint/*`, `package.json` lint script) is a **user-approval lane**: agents don't tighten, loosen, or wire around it, including adding rules or editing `BASELINE`, without an explicit request in the task.

### Svelte framework rules (lint stage S)

The Svelte side of the maximalist rollout (research: `~/Documents/Research/svelte-linting-llm-era-research.md`), scoped to `**/*.svelte` in `eslint.config.js`:

- **Compiler surface is gated**: `svelte/valid-compile` promotes every Svelte compiler warning — all 44 `a11y_*` codes plus the reactive/SSR correctness set — to a lint error. `build`-time warnings can no longer scroll past; suppressing one needs a counted `svelte-ignore` (see "Suppression lanes") or a lint-config edit (user-approval lane).
- **Prerender safety + Svelte 5 contracts**: `no-top-level-browser-globals` (top-level `window`/`document` would break the build), `require-event-prefix` (typed `on*` naming for void-returning callback props), `valid-prop-names-in-kit-pages` and `no-navigation-without-resolve` (already on via `recommended`).
- **Doctrine as gates**: `block-lang {script:'ts', style:null}` (TypeScript components, plain CSS, no CSS tooling — ever), `no-at-const-tags` (`{const}` over `{@const}`), `no-at-debug-tags`/`no-inspect` as errors (template analog of `console.log`/`debugger`), `no-inline-styles`, `no-target-blank`, `button-has-type`.
- **Review economics**: `sort-attributes` (one stable, spread-safe order — the template's `perfectionist`), `max-lines-per-block {script:400, style:400, template:200, skipBlankLines, skipComments}` (rebinds the cap stage 2 released for Svelte; measured: counting real code only, the deliberately-large Player is 388 script lines, so no suppression was needed).
- **Dead classes**: `no-unused-class-name` with an allowlist derived from `app.css` at config-load time (the rule can't see the global design layer; the derived regex means the allowlist can never drift from its source). Covers the template/CSS boundary `knip` can't see.
- **The check lane hardens the same way**: `pnpm check` runs `svelte-check --fail-on-warnings` — the `--max-warnings 0` analog for the `svelte`/`css` diagnostic sources (warnings are half-passes there too).

### pi-lens (advisory diagnostics)

The pnpm gate commands are the contract; pi-lens is the per-edit advisory surface on top. The deliberate overlap is a preview, not duplicated effort:

- **The mirror lanes can't drift from the gates**: pi-lens dispatches eslint config-first (same engine, same `eslint.config.js`, same bare rule ids — an edit-time preview of exactly what `pnpm lint` will enforce), and svelte-language-server's compiler warnings share the same source `svelte/valid-compile` gates. `svelte-ignore` comments are honored by both sides, so the suppression ratchet stays the single ledger; the separate `pi-lens-ignore` comments (two files, TS-side) are advisory-only and are never counted by the ratchet.
- **Engines the repo doesn't use are denied in `.pi-lens.json`** (`dispatch.disabledRunners: biome-check-json, oxlint` — binaries deliberately absent; Svelte dispatch selects them as `kind: jsts`, but they can never produce findings there). Re-add only on adoption (watch-list: Oxlint Language-Plugins RFC, Biome Svelte support).
- **Unique lens lanes stay**: opengrep (security, incl. `server/dl/`), typos, LSP types/navigation, and the custom tree-sitter/ast-grep domain rules have no counterpart in the lint stack — don't "de-conflict" them away.

### Dead code (lint stage 4, knip)

`pnpm knip` (knip.ts, wired into preflight) gates unused files, exports, dependencies, npm-catalog entries, duplicate re-exports, and named-type re-exports on:

- **Fix over ignore**: an unused export is deleted or un-exported (internal-only); an unused dependency is removed; an orphan file is deleted. Reach for an `ignore` entry only when a finding is semantically justified — and give it a trailing comment saying why, same discipline as "Suppression lanes".
- **Known blind spot**: `.svelte` is a compiled extension — knip follows imports _through_ Svelte templates (routes → components → helpers are all graphed) but cannot flag an orphaned `.svelte` file. Deleting a component means deleting or re-pointing its callers; the gate won't catch the leftover on its own.
- Entry coverage: SvelteKit routes/hooks/service worker via the kit plugin; CLI scripts via package.json scripts; `packages/*/index.ts` via each package.json `main`; vite/svelte/eslint/prettier configs via auto-plugins.

### Human-only lanes

Everything else on this page is agent-executable. The lanes where a human must be the actor or the approver, consolidated:

- **Shipping**: `pnpm deploy` / `pnpm release` never run by agents (see commands table). Agents may run `pnpm build` + verification, then hand off.
- **Lint config and budgets**: any edit to `eslint.config.js`, `scripts/lint/*`, the `pnpm lint` script, the gate `BASELINE`, or knip's policy shape — agents propose in prose; the owner applies or approves the diff (see "Suppression lanes").
- **Version cuts**: `release.sh`'s git chores (version bump, tag, push) and every edit to `CHANGELOG.md` are the owner's. Agents never touch the changelog — not even drafting `# Unreleased` bodies; the release narrative is written in the owner's voice. Propose release-note lines in prose instead, and let the owner copy or reword. (2026-11-29 directive: a drafted `# Unreleased` section was applied and then reverted on request.)

## Build Verification

- **`pnpm check`** is the primary verification after code changes: it catches TypeScript and Svelte type errors across every tsconfig project — `svelte-check` covers the root project (src + top-level configs), `check:tsc` covers the service worker, `scripts/`, and `packages/*`.
- **`pnpm build`** is slow (30+ seconds) and only needed to verify SSR/prerendering issues (e.g., `window` references during SSR) or before deployment. Do not run it after every code change; `pnpm check` is sufficient for routine changes.
- **`pnpm lint`** and **`pnpm format`** should still be run after changes.

| Scenario                                                         | Run `pnpm build`?             |
| ---------------------------------------------------------------- | ----------------------------- |
| Routine code change (components, helpers, etc.)                  | No, `pnpm check` is enough    |
| Adding/modifying a library that references `window`/browser APIs | Yes, verify SSR doesn't break |
| Changing SvelteKit config, adapters, or prerendering             | Yes                           |
| Before deployment                                                | Yes                           |

## Commands

| Command              | Purpose                                                         | When to run                         | Allowed?  |
| -------------------- | --------------------------------------------------------------- | ----------------------------------- | --------- |
| `pnpm dev`           | Start dev server                                                | n/a                                 | No        |
| `pnpm build`         | Production build to `./build/`                                  | SSR/prerender changes, pre-deploy   | Yes       |
| `pnpm preview`       | Preview production build locally                                | n/a                                 | Yes       |
| `pnpm check`         | Type-check with `svelte-check` + `tsc` (every tsconfig project) | After every code change             | Yes       |
| `pnpm lint`          | Prettier check + ESLint                                         | After every code change             | Yes       |
| `pnpm knip`          | Dead-code audit: unused files/exports/dependencies (gate)       | After every code change (preflight) | Yes       |
| `pnpm format`        | Format all files with Prettier                                  | After every code change             | Yes       |
| `pnpm data:generate` | Regenerate catalog/tracks JSON from audio files                 | n/a                                 | Yes       |
| `pnpm data:validate` | Validate audio files against schema/format/tags + ffmpeg decode | n/a                                 | Yes       |
| `pnpm deploy`        | Preflight + ship to server (test in prod; no git state)         | n/a                                 | No, never |
| `pnpm release`       | Gates + preflight + version/commit/tag/push + ship              | n/a                                 | No, never |

# Common Tasks

### Adding a new page route

1. Create `src/routes/path/+page.svelte` and `+page.server.ts`
2. If it needs URL params, use `[paramName]` directory (camelCase, matching existing slug convention)
3. Load functions can use `readCatalog()` from `src/lib/helpers/catalog.ts`
4. **Run `pnpm check && pnpm lint && pnpm format`** and fix any errors

### Adding a new component

1. Create `src/lib/components/ComponentName.svelte` (or `ComponentName/index.svelte` for multi-file)
2. Import it where used — the `#lib/*` subpath-imports convention replaced barrel re-exports (the old `src/lib/index.ts` barrel was deleted dead by the knip gate)
3. **Run `pnpm check && pnpm lint && pnpm format`** and fix any errors

## Context7 (Documentation Lookup)

Use the `ctx7` CLI to fetch current documentation **before writing or modifying any code that uses Svelte, SvelteKit, or any other library**, even if you think you know the API. Your training data may not reflect recent changes (especially Svelte 5 runes).

### When to use

- **Writing or editing any `.svelte` file** → look up Svelte 5 syntax first (runes, snippets, props)
- **Adding or modifying a route / load function** → look up SvelteKit API first (load, actions, adapters, page options)
- **Any task involving a library API, CLI tool, or SDK** → look it up first

### When NOT to use

- Refactoring without API changes
- Writing scripts from scratch with no library dependency
- Debugging business logic
- Code review
- General programming concepts

### Workflow

1. **Resolve the library**: `npx ctx7@latest library <name> "<query>"`
   - Use the official library name with proper punctuation (e.g. `"Next.js"` not `"nextjs"`, `"Three.js"` not `"threejs"`)
   - The query is required and directly affects result ranking; use the user's full question as the query
2. **Pick the best match** from the results by: exact name match, description relevance, code snippet count, source reputation (High/Medium preferred), and benchmark score (higher is better). If results look wrong, try alternate names or rephrased queries.
3. **Fetch docs**: `npx ctx7@latest docs <libraryId> "<query>"`
   - Library IDs use `/org/project` format (e.g. `/sveltejs/kit`, `/saadeghi/daisyui`); the `/` prefix is required
   - For version-specific docs, use `/org/project/version` from the `library` output (e.g. `/vercel/next.js/v14.3.0`)
4. **Answer using the fetched docs**

You MUST call `library` first to get a valid ID unless the user provides one directly in `/org/project` format. Do not run more than 3 commands per question. Do not include sensitive information (API keys, passwords, credentials) in queries.

If a command fails with a quota error, inform the user and suggest `npx ctx7@latest login` or setting `CONTEXT7_API_KEY` for higher limits. Do not silently fall back to training data.
