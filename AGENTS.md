# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what the product does today and how it's built. Read it first.
- `docs/changes/<branch name>/`: one folder per change, named after its branch, with the change's `intent.md` (what it's for) and `plan.md` (how it gets built). Read only the current change's folder, the one named after the branch you're on. The others are past changes.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Follow them in every change.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you call any work finished, and fix failures until it passes. It runs the type checks, the backend unit tests (pytest), the frontend unit tests (Vitest) and every end-to-end test (Playwright, including the stress run). Every step runs even if an earlier one fails, and it exits non-zero if any test fails. Never mark work done while it fails, and never skip or weaken a test to make it pass.
