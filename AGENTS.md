# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what the product does today and how it's built. Read it first.
- `docs/changes/<branch name>/`: one folder per change, named after its branch, with the change's `intent.md` (what it's for) and `plan.md` (how it gets built). Read only the current change's folder, the one named after the branch you're on. The others are past changes.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Follow them in every change.
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge.

Update `docs/STATUS.md` when you finish a piece of work

When code changes what it does, uses or names, update every line of `docs/spec.md` and the change's `plan.md` that describes it in the same step, tables included. Every review so far has found docs that no longer matched the code.

## Checks

Run `npm run check` before you call any work finished, and fix what it finds until it passes. It runs:

- Prettier and ESLint for the frontend, and ruff format and ruff check for the backend, with a maximum complexity of 15 per function
- a gitleaks scan for secrets across the history and the working copy, skipping what git ignores, such as `.env`
- `npm test`: tsc and ty type checks, the backend (pytest) and frontend (Vitest) unit tests with at least 80% coverage, and every end-to-end test (Playwright, including the stress run)

`npm run check:quick` runs the same without the end-to-end tests, for a faster loop while working. `npm run format` fixes the formatting. Every step runs even if an earlier one fails, and it exits non-zero if any fails.

Never mark work done while `npm run check` fails. Never skip or weaken a test, a lint rule or the coverage minimum to make it pass, and never add `eslint-disable`, `noqa` or type-ignore comments. If a rule doesn't suit, ask the owner.

Fix each bug a review finds with a test that fails on the old code. Every Important bug found so far got past all the checks.

Hooks back this up. A git pre-commit hook (lefthook) formats the staged files, then runs lint, types and gitleaks. Don't skip it with `--no-verify` or `LEFTHOOK=0`. For Claude Code, a Stop hook runs `npm run check:quick` when a turn ends and sends any failure back once. A PreToolUse hook refuses any edit to `.env`, including a shell command that so much as names the file, so write text that mentions it with the file tools.
