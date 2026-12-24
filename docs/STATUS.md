The MVP is built from `docs/changes/mvp/plan.md`, on the `mvp` branch, and ready for the owner to try. `docs/spec.md` describes the product as it stands.

## Running Accountable

**Once, before the first run,** install two free tools:

1. **Node.js**, version 24 or later, from [nodejs.org](https://nodejs.org) (choose the LTS download).
2. **uv**, from [docs.astral.sh/uv](https://docs.astral.sh/uv/getting-started/installation/). It looks after Python for you.

**To start it,** open a terminal in this folder and type:

```
npm run dev
```

The first time, it downloads what it needs, which takes a minute or two and needs the internet. After that it works offline. When it says **Accountable is running at http://localhost:5173**, open that address in Chrome.

**Keep the terminal window open** while you use Accountable. Closing it, or pressing **Ctrl+C** in it, stops the app. Your data is kept, so run `npm run dev` again next time.

**To start again from the sample data,** run `npm run seed`. It lists what will be lost and asks you to type `yes`. This can't be undone.

**To back up your data,** stop the app, then copy the file `data/accountable.db` somewhere safe. To restore, stop the app and copy it back.

**To check everything works,** run `npm run check`.

## Progress

- Done: `docs/intent.md` (now `docs/changes/mvp/intent.md`) agreed. An interview settled the rules for deleting records, which links are required, Won and Lost on the pipeline, which timelines show an activity, the probability of close for each stage, the close date when a deal is won or lost, and the dashboard's 12-month range.
- Done: `docs/spec.md` agreed, with requirements, technical design and visual design. All 8 concerns at its top were settled by accepting their recommendations.
- Done: `docs/spec.md` rewritten in full detail. Concerns are split into Decided, Worth knowing and Calls made. Part 1 has numbered requirements (shell, tables, forms, deleting, stage changes, activities, record pages, pipeline, dashboard, sample data, running, quality). Part 2 covers architecture, the finished repo layout, libraries with versions, data model, backend rules, API, frontend, screens with wireframes, visual design, motion, words, commands, security and testing.
- Done: `docs/TECH_STACK.md` lists the libraries and technical choices from the spec.
- Done: three mockups of the dashboard and pipeline in `docs/mockups/`: `1-ledger`, `2-spotlight` and `3-workbench`. Each is one HTML file with a dashboard and a pipeline view (add `#pipeline` to the address), plus a screenshot of each view. All three use the same example figures from `shared.js`.
- Done: mockup 4, `4-workbench-plus`, made from the owner's feedback: mockup 3's look and pipeline, mockup 2's revenue and won-and-lost charts, an improved funnel (joined shape, value dropped per step, weakest step, win rate), and a follow-ups pane that folds to a strip (`?pane=closed`). Screenshots of the dashboard open and folded, and of the pipeline.
- Done: `docs/spec.md` records mockup 4 under "Chosen design", with the reasons. H1, H6 and H7 are updated, H7a is new, and the shell, dashboard, pipeline, type, tokens, charts and motion sections now match mockup 4.
- Done: the owner confirmed mockup 4 as the chosen design on 23 Dec 2026.
- Done: `docs/plan.md` (now `docs/changes/mvp/plan.md`) written, with the files that change, nine phases of work, the risks and the tests that prove it.
- Done: `docs/plan.md` gained Foundation rules (SQLite only in `db.py`, code grouped by area, no layers or generic CRUD, `today` passed in, nothing for undesigned features), two matching risks and a check at the end of each phase. `docs/spec.md` now splits `schemas/` by area.
- Done: Phase 1, skeleton and commands. `npm run dev` sets up, checks the ports, starts both servers and prints the address; Ctrl+C stops both. `npm test` runs the type check, pytest, Vitest and Playwright. Playwright starts its own servers and database per worker and fails a test on any console error, warning or outside request. Starlette 1.11 wants `httpx2` for its TestClient, so the dev group uses that in place of `httpx`.
- Done: Phase 2, data model and rules. `db.py` (foreign keys on, busy timeout, write lock, `BEGIN IMMEDIATE` for writes), the five tables, `rules.py` (usual probabilities, late, expected revenue, `apply_stage_change`, moves and renumbering) and `shared/expected-revenue-cases.json`, with `test_rules.py`, `test_expected_revenue.py` and `test_moves.py`.
- Done: Phase 3, sample data, first start and seeding. `sample_data.py` builds M3's records and full stage histories from the day of seeding. A new database is built under `accountable.creating.db` and renamed once filled; an existing one is never seeded. `npm run seed` shows what will be lost and asks for `yes`, takes `--yes`, and stops without wiping when no one is at the keyboard. Tested by `test_sample_data.py` (an ordinary day, the 1st of a month, 31 Dec and 1 Mar) and `test_startup.py`.
- Done: Phase 4, the API. Every route in the spec's API table, schemas per area with plain-words errors per field, merged timelines, trusted hosts, JSON-only bodies and no CORS. Tested by `test_records.py`, `test_deletes.py`, `test_validation.py`, `test_timeline.py`, `test_security.py` and `test_moves.py`.
- Done: Phase 5, dashboard data. `dashboard.py` works out the figures and notes, 12 months of revenue and won/lost (zeros for empty months), the band, the funnel from stage history (share kept, value dropped, weakest step, win rate), follow-ups grouped and recent activity, all in one `GET /api/dashboard` reply (about 5ms on the sample data). Tested by `test_dashboard.py` and `test_funnel.py`.
- Done: Phase 6, frontend foundation, tables, forms and deleting. Brand tokens and local fonts, the rail, the connection-lost banner, failed-read and empty states, the three tables (search ignoring case and accents, sort with blanks last, 50 a page, all kept in the address, Contacts status filter), the side-panel forms with plain-words errors and **Add "…"** in the organization picker, and delete previews that say what goes with a record. Tested by the `lib`, `DataTable` and `DealForm` Vitest files, `start.spec.ts`, `records.spec.ts` and `data.spec.ts`. Stage and status use the browser's own dropdown rather than Radix Select.
- Done: Phase 7, record pages, timelines and the pipeline. Organization, contact and deal pages (stage dropdown on the deal page), timelines with **Log activity**, follow-up chips, instant tick and untick, edit and delete, **Show more**. The pipeline matches mockup 4: stage-tinted columns that scroll on their own, totals that change as a card lands, **Add deal** per column, Late tint, drag with the mouse or keyboard (Space, arrows, Space, Escape) with screen-reader announcements, rollback with a message on failure, and P8's message on Won or Lost. Tested by `totals.test.ts`, `reorder.test.ts`, `pipeline.spec.ts` and `activities.spec.ts`; the dashboard tick is tested with Phase 8.
- Done: Phase 8, the dashboard, matching mockup 4 at 1440×900 with the pane open and folded. The greeting and summary, four linked figures, the revenue line on the Midnight panel (dashed "so far" month, best-month pill, drawn in once), won and lost bars, the SVG sales funnel (`funnelGeometry.ts`), the open pipeline band, and the follow-ups pane that folds to an 84px strip and remembers it. Ticking a follow-up done leaves the list at once and comes back if the save fails. Every chart and list has an empty state and a text summary. Tested by `funnelGeometry.test.ts`, `useSidePane.test.ts`, `SidePane.test.tsx` and `dashboard.spec.ts`.
- Done: Phase 9, hardening and the check by hand. `failures.spec.ts`, `quality.spec.ts` (keyboard reach and focus rings, AA contrast on every screen, chart summaries, reduced motion, 1280×720 and 1440×900), `security.spec.ts` and `stress.spec.ts` (at the Q1 sizes: dashboard data about 10ms, tables about 100ms, search keystrokes under 20ms, drag frames under 40ms for 95% of frames). Fixed along the way: tables too wide at 1280px (text now wraps between words, emails and websites are cut short with the full text on hover), slow drags at 500 deals, instant ticks on timelines, a keyboard move that went down instead of across, and an invisible tooltip figure on the revenue chart. `npm test` passes from a clean copy with no `node_modules`, `.venv` or `data/`, and `npm run dev` starts with npm and uv forced offline.
- Done: `npm test` now runs every step even when an earlier one fails, prints a pass/fail summary and exits non-zero if any test fails (checked with a deliberately failing test). Vitest, like Playwright, now fails on a stray `.only`. `AGENTS.md` says to run `npm test` and fix failures before calling work finished.
- Done: compared the running app with mockup 4 in Playwright (dashboard open and folded, and the pipeline). Layout, colours and type match; the figures differ only because the sample data is dated from today. Two fixes: the follow-ups pane now shows the first 4 overdue and the first 3 for the next 7 days, as the mockup does, with **Show N more** for the rest (group counts stay whole), so Recent activity stays in view; and the revenue chart's axis now uses round steps with room above the top month ($0, $100k, $200k), with grid lines only at those steps. Tested by `revenueAxis.test.ts`, `dashboard.spec.ts` and `start.spec.ts`. Folded, the mockup's charts grow taller because its SVGs scale; the spec keeps chart text at fixed sizes, so the app only widens them.
- Done: docs reorganized for future changes. `intent.md` and `plan.md` moved to `docs/changes/mvp/`. `docs/spec.md` now describes the whole product as it stands, with the problem statement, who uses it and what isn't in it yet, and matches what was built (pane counts, JSON errors, working offline, the repo layout). `AGENTS.md` says to read the spec first and only the current branch's change folder, and `docs/REVIEW.md` flags code the spec doesn't describe. `AGENTS.md` also points to `docs/STANDARDS.md`, and the review checks changes against it.
- Done: `npm run check`, on the `harness` branch. It runs Prettier and ESLint (TypeScript, React Hooks and jsx-a11y recommended rules, no warnings) on the frontend, ruff format and ruff check on the backend, a complexity limit of 15 per function, a gitleaks scan of every commit and of the working copy minus what git ignores, then `npm test`, which now also runs ty and needs 80% unit test coverage. `npm run check:quick` skips Playwright and `npm run format` fixes formatting. `AGENTS.md` says to run `npm run check`. What the checks found was fixed without loosening any rule: FastAPI dependencies use `Annotated`, inserts go through `db.insert_one`, long functions were split, React Hook Form's `watch` became `useWatch`, pipeline cards are buttons inside list items so each column is a real list, and the record picker is announced as a combobox. A flaky wait in `pipeline.spec.ts` was fixed and the unused `useWrite` removed. 221 new Vitest tests took frontend coverage from 35% to 98% of statements (94% of branches); backend coverage is 95%. `.gitattributes` keeps files LF so Prettier passes on Windows. `npm run check` passes: pytest 191, Vitest 338, Playwright 68.
- Done: three hooks.
  - **Pre-commit (`lefthook.yml`).** It formats the staged files and stages the result. Then it runs ESLint and ruff check on them, tsc and ty, and gitleaks on the staged changes (`scripts/gitleaks.mjs --staged`). It takes about 2 seconds and skips the tests. `npm install` installs it, and `setup.mjs` does if it's missing.
  - **Claude Code Stop hook (`.claude/hooks/check-on-stop.mjs`).** It runs `npm run check:quick` when a turn ends. On a failure it blocks the stop once, with the failures, and then lets the next stop through.
  - **Claude Code PreToolUse hook (`.claude/hooks/protect-env.mjs`).** It refuses any edit to `.env`, including any shell command that names the file, even in prose.
  - **Tests, pre-commit:** probe files. Real commits were blocked by an ESLint error, a type error, a ruff error and a fake AWS key. A ty error was caught. Formatting was fixed and staged, and a partly staged file kept its unstaged lines.
  - **Tests, `.env` guard:** 14 sample tool calls, and live.
  - **Tests, Stop hook:** passing, unchanged and failing code, on the first stop and on the stop after a block.
- Done: CI in `.github/workflows/ci.yml`, one job named `check`, on every push to any branch.
  - **Steps:** gitleaks first (`scripts/gitleaks.mjs`, the pinned and checked binary, over the full history), then Node 26 and the latest uv (setup-uv pinned to v10.4.2), `npm ci`, and `npm run check` with the runner's Google Chrome. On a failure it uploads `playwright-report/`, which Playwright now writes on every run. It needs no secrets.
  - **Checked locally:** the workflow passes GitHub's workflow schema, the lockfile has the Linux builds of its native packages, a found secret fails the gitleaks step, and `npm run check` passes and writes the report.
  - **First run on GitHub:** everything passed except the drag stress test. 69 frames were drawn, the 95th percentile was 83ms against the 50ms limit, and the longest frame was 250ms. Locally the same test gives 22ms and 150ms. The runner has no graphics card and runs at about half this computer's speed.
  - **Owner's decision:** in CI the drag test now only fails on a freeze, a frame over 500ms. Local runs keep the 50ms and 300ms limits.
- Done: `docs/IMPROVE.md`, the steps for improving the harness at Deploy, after the review fixes and before the merge. `AGENTS.md` points to it. `docs/review.md` was renamed `docs/REVIEW.md` to match the name IMPROVE.md uses, which also matters on Linux and GitHub, where names are case-sensitive.

## Review findings (23 Dec 2026)

A review of the `mvp` branch against `main`, using `docs/REVIEW.md`, found nothing Important. `npm test` passed. These were found, and all are now fixed:

1. **Fixed. Bug: a server error showed the connection-lost banner.** An unexpected backend error came back as plain text, which the app read as "Can't reach Accountable" (N5) even though the backend was running. The backend now answers every unexpected error in JSON ("Something went wrong. Try again."), so the app shows the failed-read message (N6). The banner is kept for when the backend really can't be reached. Tested by `test_validation.py` and the new `lib/api.test.ts`.
2. **Fixed. Bug: overlapping pipeline moves could flicker.** A failed move used to put back the whole board from before its drop, undoing any other move still being saved. Now only its own card goes back (`undoMove` in `reorder.ts`). The board refetches after a failure only once no other move is saving, a drop cancels any board refetch already on its way, and the board doesn't refetch on focus while a move is saving. Tested by `reorder.test.ts` and a new test in `failures.spec.ts`, which fails on the old code.
3. **Fixed. Docs drift.** `plan.md` now says `npm test` runs every step and lists `lib/api.test.ts`. The spec, `plan.md` and `TECH_STACK.md` now say stage and status use the browser's own dropdown, and that the backend tests use `httpx2`.
4. **Fixed. Nit: "Next 7 days" covered 8 days.** It's now today and the 6 days after it, and the spec's Terms table says so. Tested by `test_dashboard.py`.
5. **Fixed. Nit: the funnel's 12-month window compared UTC creation times with local midnight.** The window now starts at local midnight turned into UTC. Tested by `test_funnel.py` with fixed time zones, so it passes wherever it runs.
6. **Fixed. Nit: loading one contact worked out the last activity for every contact.** It now works out only that contact's. Tested by `test_timeline.py`.

`npm test` passes after the fixes: pytest 189, Vitest 117, Playwright 67.

## Second review findings (23 Dec 2026)

A second review, of the branch with the fixes above, found one Important issue and three nits. These were found, and all are now fixed:

1. **Fixed. Important: the app stopped loading data after the browser went offline.** TanStack Query's default network mode paused every fetch when the window fired an `offline` event (Wi-Fi dropping, airplane mode), although the backend is on the same computer. Pages not yet loaded stayed on "Loading…" and tables stopped refreshing after saves, which broke C2. Since the first round of fixes, pipeline moves go through a mutation, so a move also paused instead of saving. Queries and mutations now always run (`networkMode: "always"` in `App.tsx`), and a backend that really can't be reached still shows the banner (N5). Tested by a new test in `failures.spec.ts`, which fails on the old code.
2. **Fixed. Nit: the funnel read the computer's time zone inside `dashboard.py`.** `deps.get_zone()` now gives this computer's zone, with its summer-time rules for any date, and the dashboard route passes it down. Tests fix the zone, so they pass wherever they run. Tested by `test_funnel.py`.
3. **Fixed. Nit: `plan.md`'s "Existing files" table still said `docs/TECH_STACK.md` is not changed.** It now says what changed and why.
4. **Fixed. Nit: the unexpected-error test started a second copy of the app.** It now uses a `crashing_client` fixture that shares the `client` fixture's setup.

`npm test` passes after the fixes: pytest 191, Vitest 117, Playwright 68.

## Ideas for later

- Dashboard right pane: make Follow-ups and Recent activity two separate cards that each scroll on their own, so Recent activity is in view without scrolling past every follow-up.
- Deal and contact pages: show the timeline first, with the Log activity form after it, not above it.
- Log activity: keep it folded behind a **Log activity** button, so What happened, When and Follow up only appear when someone wants to log something.
- Log activity: make choosing Note, Call or Email clearer, so it's obvious a type needs picking.
