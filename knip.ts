// Knip: dead-code gate (stage 4 of the lint-maximalism rollout). Finds
// unused files, exports, dependencies — and, with the areas below enabled,
// unused namespace/named types, class members, duplicate exports, and unused
// pnpm catalog entries. Wired into preflight (scripts/lib/preflight.sh, in
// the disable-gate → data:generate gap) so dead code never ships. Policy:
//
// - Fix the code instead of ignoring: delete the file/export/dependency.
// - An `ignore` entry (per workspace, or `ignore`/`ignoreDependencies` at
//   top level) needs a reason in its trailing comment, same discipline as
//   AGENTS.md "Suppression lanes".
// - Entry coverage: SvelteKit routes/hooks/service worker come from the
//   @sveltejs/kit plugin; CLI scripts (data:generate, data:validate, ...)
//   are parsed from package.json scripts; configs (vite, svelte, eslint,
//   prettier) from their auto-plugins. Only packages/*/index.ts is manual.
import { defineConfig } from 'knip/config';

export default defineConfig({
	// Monorepo: root-level entry/project are IGNORED when workspaces exist —
	// the root app configures itself under "." (see knip configuration-hints).
	// Entries: SvelteKit routes/hooks/service worker come from the kit plugin,
	// CLI scripts parse out of package.json scripts, and packages/*/index.ts
	// is declared by each package.json"main" — none repeated here.
	workspaces: {
		'.': {
			entry: [],
			// .svelte must stay LISTED or knip nags a permanent "compiled
			// extension excluded" hint — but know what it does: compiled
			// extensions are never glob-matched as project files (orphaned
			// .svelte files are a documented blind spot); components enter
			// the graph through kit-plugin entries and import resolution,
			// whose template imports ARE followed.
			project: [
				'src/**/*.{ts,js,svelte}',
				'scripts/**/*.{ts,js,mjs}',
				'{vite.config,svelte.config,eslint.config}.{ts,js}'
			]
		},
		'packages/*': {
			entry: [],
			project: ['**/*.ts']
		}
	},
	// Everything the default run skips: named type re-exports, namespace
	// members, enum members, duplicate re-exports, unused catalogs.
	// (v5's classMembers/classTypes rule areas no longer exist in v6.)
	include: [
		'types',
		'nsExports',
		'nsTypes',
		'enumMembers',
		'namespaceMembers',
		'duplicates',
		'catalog'
	]
});
