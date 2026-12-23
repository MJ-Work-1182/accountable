# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you call any work finished, and fix failures until it passes. It runs the type checks, the backend unit tests (pytest), the frontend unit tests (Vitest) and every end-to-end test (Playwright, including the stress run). Every step runs even if an earlier one fails, and it exits non-zero if any test fails. Never mark work done while it fails, and never skip or weaken a test to make it pass.
