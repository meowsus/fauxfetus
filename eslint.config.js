import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import perfectionist from 'eslint-plugin-perfectionist';
import sonarjs from 'eslint-plugin-sonarjs';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import { fileURLToPath } from 'node:url';
import ts from 'typescript-eslint';

const gitignorePath = fileURLToPath(new URL('./.gitignore', import.meta.url));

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
			// Static utility classes (e.g. ripper's Apev2Writer) are allowed;
			// instance-holding classes with only statics stay forbidden.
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
		files: ['src/**', 'scripts/**', 'packages/ripper/**', 'eslint.config.js'],
		plugins: { perfectionist },
		rules: {
			'perfectionist/sort-exports': ['error', { order: 'asc', type: 'alphabetical' }],
			'perfectionist/sort-objects': ['error', { order: 'asc', type: 'alphabetical' }]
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
