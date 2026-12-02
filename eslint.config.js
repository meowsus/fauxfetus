import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import perfectionist from 'eslint-plugin-perfectionist';
import sonarjs from 'eslint-plugin-sonarjs';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript-eslint';

const gitignorePath = fileURLToPath(new URL('./.gitignore', import.meta.url));

// svelte/no-unused-class-name can only see styles inside the component's own
// <style> block, but the design system deliberately keeps some class voices
// global (`.cap`, `.tnum`, `.vh`, the ledger grammar). Those live in the
// design layer split: `packages/ui/src/css/mothwing.css` (core + component
// voices) and `src/app.css` (page grammar). Deriving the allowlist from both
// at config-load time — one read per ESLint run — means the gate can never
// drift from its source of truth: a class leaves the design layer and it
// stops being blanket-allowed the next lint.
function globalClassAllowlist() {
	const css = ['src/app.css', 'packages/ui/src/css/mothwing.css']
		.map((file) => readFileSync(new URL(`./${file}`, import.meta.url), 'utf8'))
		.join('\n');
	const names = [...css.matchAll(/\.([A-Za-z][\w-]*)/g)].map((match) => match[1] ?? '').sort();
	// The plugin parses allowlist entries wrapped in `/…/` as a regex and a
	// bare string as a literal class name — it must stay a regex to match
	// the whole generated list.
	const pattern = `^(${names.join('|')})$`;
	return `/${pattern}/`;
}

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	...ts.configs.strictTypeChecked,
	...ts.configs.stylisticTypeChecked,
	...svelte.configs.recommended,
	prettier,
	...svelte.configs.prettier,
	{
		languageOptions: {
			globals: { ...globals.browser, ...globals.node }
		},
		// Unused disable directives fail the run (ESLint default is a mere
		// warning): a directive that no longer silences anything is deleted,
		// not left as decoration — and the suppression count can only move
		// deliberately (gate: scripts/lint/disable-gate.mjs, AGENTS.md
		// "Suppression lanes").
		linterOptions: { reportUnusedDisableDirectives: 'error' },
		rules: {
			// Suppression wall (stage 3 of the lint-maximalism rollout):
			// ts-ignore and ts-nocheck are banned outright, and expect-error
			// only counts with a real description — @ts-expect-error without
			// one is just an untracked ts-ignore.
			'@typescript-eslint/ban-ts-comment': [
				'error',
				{
					minimumDescriptionLength: 20,
					'ts-expect-error': 'allow-with-description',
					'ts-ignore': true,
					'ts-nocheck': true
				}
			],
			'@typescript-eslint/consistent-type-imports': 'error',
			// Static utility classes are allowed; instance-holding classes with
			// only statics stay forbidden.
			'@typescript-eslint/no-extraneous-class': ['error', { allowStaticOnly: true }],
			// Interpolating numbers into format strings (counts, durations, sizes)
			// is the data texture of this codebase; `String(n)` noise serves no
			// one. Null/undefined/boolean/any interpolation stays forbidden.
			'@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	// The `throw error(...)` helper is the SvelteKit idiom for load failures —
	// kit's overloads type the thrown value as `never`, which the rule reads
	// as a non-Error throw. Route-scoped so lib/ keeps the strict rule, where
	// throwing real Errors is the norm.
	{ files: ['src/routes/**'], rules: { '@typescript-eslint/only-throw-error': 'off' } },
	// packages/ui is the presentational component library: its anchors emit
	// hrefs that arrive resolved from the routes — placement law (path
	// builders + kit's resolve) lives app-side, not in the components.
	// no-navigation-without-resolve assumes the opposite split (kit-visible
	// components resolve inline), so inside the library the rule would force
	// $app back in and unmake that boundary (owner-approved 2026-11-30).
	// It stays at full strength everywhere else — notably src/, where every
	// internal link still routes through typed resolve().
	{
		files: ['packages/ui/src/**'],
		rules: { 'svelte/no-navigation-without-resolve': 'off' }
	},
	// Caps + duplication checks (stage 2 of the lint-maximalism rollout):
	// agents move fast, so complexity, nesting, and arity are capped and
	// duplicated logic is called out — the ASE '26 finding (+53% vs +27%
	// cognitive-complexity growth in agent repos without committed config)
	// is the reason.
	{
		files: [
			'**/*.svelte',
			'**/*.svelte.js',
			'**/*.svelte.ts',
			'**/*.ts',
			'eslint.config.js',
			'scripts/**/*.mjs'
		],
		plugins: { sonarjs },
		rules: {
			complexity: ['error', 12],
			'max-depth': ['error', 3],
			'max-params': ['error', 4],
			'sonarjs/cognitive-complexity': ['error', 15],
			'sonarjs/no-collapsible-if': 'error',
			'sonarjs/no-duplicated-branches': 'error',
			'sonarjs/no-identical-functions': 'error'
		}
	},
	// File length is capped for .ts only: Svelte components are exempt
	// (the Player is deliberately large), stage-0 policy.
	{
		files: ['**/*.ts', 'eslint.config.js', 'scripts/**/*.mjs'],
		rules: { 'max-lines': ['error', { max: 400 }] }
	},
	// Deterministic ordering for readable diffs (stage 2). Key-ordered object
	// literals are read far more often than written; sort-exports keeps the
	// barrels alphabetical. The data packages are excluded from sort-objects:
	// their literals define shipped JSON key order (catalog.json et al.), and
	// reordering would churn sidecar bytes with zero semantic value.
	{
		files: ['src/**', 'packages/ui/**', 'scripts/**', 'eslint.config.js'],
		plugins: { perfectionist },
		rules: {
			'perfectionist/sort-exports': ['error', { order: 'asc', type: 'alphabetical' }],
			'perfectionist/sort-objects': ['error', { order: 'asc', type: 'alphabetical' }]
		}
	},
	// Svelte maximalism (stage-S of the lint-maximalism rollout; research:
	// ~/Documents/Research/svelte-linting-llm-era-research.md). Three tiers:
	// compiler surface (`valid-compile` promotes every Svelte compiler
	// warning — all 44 a11y codes plus the reactive/SSR correctness set —
	// to a lint error, so vite-build warnings can no longer scroll past);
	// framework contracts (SSR-safe globals, Kit/event naming, doctrine
	// locks like block-lang); review economics (attribute order, block
	// caps, dead classes). Numbers from the 2026-11-29 trial against this
	// corpus are noted per rule: 19 of the 21 rules had zero findings on
	// adoption (pure lock-in); the non-zero ones were fixed or capped
	// before enforcement landed.
	{
		files: ['**/*.svelte'],
		rules: {
			'svelte/block-lang': [
				// Mothwing doctrine as a gate: TypeScript components, plain
				// CSS — a `lang` ever reaching a block fails here, not in review.
				'error',
				{ script: 'ts', style: null }
			],
			'svelte/button-has-type': 'error',
			// Cap each block, not the file: core max-lines penalizes `.svelte`
			// CSS, which is why stage 2 exempted Svelte from caps. Skipping
			// blanks/comments measures real code: the Player (the one
			// deliberately-large component) measures 388 script lines this
			// way, so the cap binds future Player-scale giants without any
			// suppression for the existing one.
			'svelte/max-lines-per-block': [
				'error',
				{
					script: 400,
					skipBlankLines: true,
					skipComments: true,
					style: 400,
					template: 200
				}
			],
			'svelte/no-add-event-listener': 'error',
			// `{const}` replaced `{@const}`; `{const}` compiles on svelte 5.59.
			'svelte/no-at-const-tags': 'error',
			'svelte/no-at-debug-tags': 'error',
			'svelte/no-bind-value-on-checkable-inputs': 'error',
			'svelte/no-conflicting-module-names': 'error',
			'svelte/no-inline-styles': 'error',
			'svelte/no-inspect': 'error',
			'svelte/no-nested-style-tag': 'error',
			'svelte/no-target-blank': 'error',
			// This site is 100% prerendered: a top-level browser global breaks
			// the build, so it fails at the edit instead (understands $app/env
			// `browser` and `typeof` guards).
			'svelte/no-top-level-browser-globals': 'error',
			'svelte/no-unused-class-name': [
				// Dead-class detector for the one boundary knip can't see. The
				// allowlist (below) covers classes whose styles live in the
				// global design layer; everything else must style itself in
				// the component's own <style> block.
				'error',
				{
					allowedClassNames: [globalClassAllowlist()]
				}
			],
			'svelte/prefer-attribute-interpolation': 'error',
			'svelte/prefer-const': 'error',
			// Svelte 5 callback-props naming, typed: void-returning function
			// props must read as events (`on*`); value-returning props are
			// exempt by the rule's type inspection.
			'svelte/require-event-prefix': 'error',
			'svelte/require-optimized-style-attribute': 'error',
			// Everything the Svelte compiler warns about is an error here.
			// No `warningFilter`/`onwarn` exclusions on purpose: suppressing a
			// code from this lane would take either a `svelte-ignore` comment
			// (counted by the suppression ratchet) or a lint-config edit (the
			// documented user-approval lane).
			'svelte/valid-compile': ['error', { ignoreWarnings: false }],
			'svelte/valid-style-parse': 'error'
		}
	},
	// Type-aware linting for every TS-bearing file: `projectService` walks
	// up from each file to its nearest tsconfig — root tsconfig.json (src),
	// packages/*/tsconfig.json, scripts/tsconfig.json,
	// src/service-worker/tsconfig.json. Files outside every project tree
	// (eslint.config.js itself) are linted without type info by the base
	// configs above.
	{
		files: [
			'**/*.svelte',
			'**/*.svelte.ts',
			'**/*.svelte.js',
			'**/*.ts',
			'eslint.config.js',
			'scripts/**/*.mjs'
		],
		languageOptions: {
			parserOptions: {
				extraFileExtensions: ['.svelte'],
				parser: ts.parser,
				projectService: true
			}
		}
	}
);
