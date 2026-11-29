import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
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
		rules: {
			'@typescript-eslint/consistent-type-imports': 'error',
			// Interpolating numbers into format strings (counts, durations, sizes)
			// is the data texture of this codebase; `String(n)` noise serves no
			// one. Null/undefined/boolean/any interpolation stays forbidden.
			'@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
			// Static utility classes (e.g. ripper's Apev2Writer) are allowed;
			// instance-holding classes with only statics stay forbidden.
			'@typescript-eslint/no-extraneous-class': ['error', { allowStaticOnly: true }],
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
			'scripts/build/*.mjs'
		],
		languageOptions: {
			parserOptions: {
				parser: ts.parser,
				projectService: true,
				extraFileExtensions: ['.svelte']
			}
		}
	}
);
