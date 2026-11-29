// Suppression count gate (stage 3 of the lint-maximalism rollout, AGENTS.md
// "Suppression lanes"): ratchets the number of suppression directives in
// first-party source. Run from preflight (scripts/lib/preflight.sh); zero
// tolerance is rejected in favor of a deliberate budget — both directions
// fail, so the baseline only moves on purpose.
//
// - Count > BASELINE: a suppression was added. Fix the code; if truly
//   unavoidable, bump BASELINE here with justification in AGENTS.md.
// - Count < BASELINE: a suppression was removed — lower BASELINE to lock
//   the win in.
//
// Usage itself is policed by ESLint: ban-ts-comment (no ts-ignore/ts-nocheck,
// expect-error needs a 20+ char description), reportUnusedDisableDirectives:
// 'error', and svelte/no-unused-svelte-ignore for in-template suppressions.
// This gate is the count ratchet on top, per the research finding that
// comment suppressions are the agent's favorite escape hatch (both companion
// research docs, Layer D). Three lanes are counted: eslint-disable directives,
// error-expectation comments, and svelte-ignore comments. The svelte-ignore
// lane is load-bearing since svelte/valid-compile promotes compiler warnings
// into lint errors and a `<!-- svelte-ignore a11y_* -->` is the in-template
// way to silence them.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import process from 'node:process';

// One line per directive; the path/count tally is printed for eyeballing.
// Current five, all documented in AGENTS.md "Suppression lanes":
//   src/app.d.ts                            1  file-scoped no-explicit-any
//   src/lib/components/JsonLd.svelte         1  svelte/no-at-html-tags
//   src/routes/news/[slug]/+page.svelte      1  svelte/no-at-html-tags
//   src/routes/+layout.svelte                1  no-unsafe-call, parser bug
//   src/lib/components/Player/index.svelte   1  no-inline-styles range on
//                                               the player <aside> (the --p
//                                               progress variable); the
//                                               matching eslint-enable line
//                                               is scope, not suppression
const BASELINE = 5;

// A suppression line: a comment marker, then the directive token. Matches
// both the line-leading form (`// eslint-disable-next-line no-x`) and the
// inline form after code (`foo(); // eslint-disable-line no-x`) — Prettier
// guarantees the whitespace before an inline marker. Prose that merely
// mentions the mechanism mid-sentence stays out of the count because the
// marker must sit directly next to the token; don't type the bare tokens
// into marker-prefixed prose anyway — a false positive fails LOUD (count >
// BASELINE), never silent, and is cured by rewording the prose.
const DIRECTIVE =
	/(?:^|\s)(?:\/\/|\/\*|<!--|\*)\s*eslint-disable(?:-line|-next-line)?(?:\s|--|$|\*\/)/;

// Described @ts-expect-error is ESLint-legal (ban-ts-comment) and counts
// against the same budget: a type-suppression escape hatch must be as
// visible as an eslint-disable one.
const TS_EXPECT_ERROR = /(?:^|\s)(?:\/\/|\/\*|<!--|\*)\s*@ts-expect-error(?:\s|--|$)/;

// `<!-- svelte-ignore code -->` suppresses the Svelte compiler warning that
// immediately follows — which since svelte/valid-compile is a lint finding.
// Same rule as above: the marker next to the token counts; prose naming the
// mechanism without the marker-adjacent token doesn't. Matches the code list
// form (`svelte-ignore a11y_missing_attribute, a11y_misplaced_scope`) and a
// bare `svelte-ignore*` wildcard.
const SVELTE_IGNORE =
	/(?:^|\s)(?:\/\/|\/\*|<!--|\*)\s(?:\{@\w+\s+)?svelte-ignore(?:\s[a-z0-9_,-]+|\*)?(?:\s|--|$)/;

// Code-bearing files that ESLint actually lints (node_modules never appears
// in git listing; AGENTS docs are prose). Bare `js` keeps the
// root configs (eslint.config.js) inside the count instead of exempting
// them by extension accident.
const CODE_DIRS = ['packages/', 'scripts/', 'src/'];
const LINTABLE = /\.(mjs|svelte\.js|svelte\.ts|svelte|ts|js)$/;
// The ratchet's own file is exempt — it must be able to name the thing it
// gates without tripping itself.
const SELF = 'scripts/lint/disable-gate.mjs';

/** Directives per file across tracked + untracked-but-not-ignored files,
 * so a dirty worktree is gated exactly like a staged one. */
function countDirectives() {
	const ls = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
		encoding: 'utf8'
	});
	if (ls.status !== 0) {
		process.stderr.write(`disable-gate: git ls-files failed: ${ls.stderr}`);
		process.exit(2);
	}
	const rows = [];
	for (const file of ls.stdout.split('\n')) {
		if (!file) continue;
		if (file === SELF) continue;
		const isRootLevel = !file.includes('/');
		if (
			!isRootLevel &&
			file !== 'eslint.config.js' &&
			!CODE_DIRS.some((prefix) => file.startsWith(prefix))
		) {
			continue;
		}
		if (!LINTABLE.test(file)) continue;
		// git lists deleted-but-not-yet-committed files too; nothing to read.
		if (!existsSync(file)) continue;
		const text = readFileSync(file, 'utf8');
		const count = text
			.split('\n')
			.filter(
				(line) => DIRECTIVE.test(line) || TS_EXPECT_ERROR.test(line) || SVELTE_IGNORE.test(line)
			).length;
		if (count > 0) rows.push({ count, file });
	}
	return rows;
}

const rows = countDirectives();
const total = rows.reduce((sum, row) => sum + row.count, 0);

for (const { count, file } of rows) {
	console.log(`${count}\t${file}`);
}

if (total === BASELINE) {
	console.log(`✓ suppression budget: ${total}/${BASELINE} — at baseline`);
	process.exit(0);
}

if (total > BASELINE) {
	console.error(
		`✗ suppression budget: ${total} > baseline ${BASELINE}.\n` +
			'  Fix the code first. If a suppression (eslint-disable or @ts-expect-error)\n' +
			'  is genuinely unavoidable, bump BASELINE in scripts/lint/disable-gate.mjs\n' +
			'  with an inline reason and a row in AGENTS.md "Suppression lanes".'
	);
} else {
	console.error(
		`✗ suppression budget: ${total} < baseline ${BASELINE}.\n` +
			'  A suppression was removed — lower BASELINE in\n' +
			'  scripts/lint/disable-gate.mjs to lock the win in.'
	);
}
process.exit(1);
