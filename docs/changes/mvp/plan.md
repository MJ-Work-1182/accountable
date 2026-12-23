# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, for the intent in `docs/changes/mvp/intent.md`. The spec is the source for every rule, word and size. This file says what gets built, in what order, what could go wrong and how we'll know it works. Where this plan and the spec disagree, the spec wins and this file gets corrected.

The look follows mockup 4, `docs/mockups/4-workbench-plus.html`. Open it with `#pipeline` for the board and `?pane=closed` for the folded pane.

## Files that change

Nothing in the repo is code yet, so almost every file is new. Requirement ids (C1, S1, H6 and so on) are from the spec.

### Existing files

| File | Change |
|---|---|
| `docs/STATUS.md` | Run instructions for someone non-technical (spec, "Commands and first run"), and a line per finished phase |
| `.gitignore` | Nothing expected. `*.db`, `*.db-journal`, `node_modules/`, `.venv/` and the Playwright folders are already ignored. Check that the temporary first-start file is too (see Risks). |
| `docs/spec.md` | Only if the build finds a gap or a mistake, and only after asking the owner |
| `docs/TECH_STACK.md` | Only to match choices the owner agreed during the build: the browser's own dropdown for stage and status, and `httpx2` for the backend tests |
| `README.md`, `docs/intent.md`, `docs/mockups/` | Not changed |

### Root

| File | What it holds |
|---|---|
| `package.json`, `package-lock.json` | Scripts `dev`, `test`, `seed`, plus `typecheck`, `test:unit`, `test:e2e` for running one suite. `frontend` as an npm workspace. Dev dependencies: `concurrently`, `@playwright/test`, `typescript`. |
| `pyproject.toml`, `uv.lock` | The `accountable` backend package, Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2, Pydantic 2. Dev group: pytest, httpx2 (Starlette 1.11's TestClient needs it in place of httpx). |
| `playwright.config.ts` | Chrome channel, `127.0.0.1`, one set of servers per worker, `reuseExistingServer` off, stress project run last and alone |
| `shared/expected-revenue-cases.json` | Value and probability pairs with the expected cents, including half-cent cases, 0%, 100% and $0 |

### Scripts (Node built-ins only, so they run before `npm install`)

| File | What it does |
|---|---|
| `scripts/setup.mjs` | Checks Node 24+ and uv, says what's missing and how to get it, runs `npm install` when `node_modules` is missing or older than `package-lock.json`, runs `uv sync --frozen` |
| `scripts/dev.mjs` | Setup, port checks for 5173 and 8000, starts both servers with concurrently using `uv run --no-sync`, waits for both, prints the address and "Keep this window open while you use it.", stops both on Ctrl+C |
| `scripts/seed.mjs` | Setup, shows the counts that will be lost, asks for `yes` (or takes `--yes`), stops without wiping if there's no one at the keyboard, then runs the backend's seed command |
| `scripts/test.mjs` | Setup, then type check, pytest, Vitest and Playwright in that order. Every step runs even if an earlier one fails, then it prints a pass/fail summary and exits non-zero if any failed |
| `scripts/servers.mjs` | Shared by `dev.mjs` and the Playwright fixtures: start a backend and a Vite server on given ports and database, wait until they answer, stop the whole process tree on every platform |

### Backend, `backend/accountable/`

| File | What it holds |
|---|---|
| `__init__.py` | Package marker |
| `main.py` | FastAPI app, trusted host check, JSON-only check on bodies, no CORS, routers under `/api`, startup creates and seeds a new database |
| `db.py` | Database path (`ACCOUNTABLE_DB` or `data/accountable.db`), engine, foreign keys on for every connection via `setconfig`, busy timeout, write lock, `create_all`, the temporary-name first start. The only file with SQLite-specific code (see Foundation rules). |
| `tables.py` | The five tables, keys, check constraint, indexes, `sqlite_autoincrement=True` |
| `schemas/common.py` | What every area's models share: the money type (dollars on the wire, cents inside, at most two decimals) and turning validation errors into plain-words messages per field |
| `schemas/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py` | Each area's request and reply models, matching its file in `routes/`, with that area's checks (F5 in organizations and contacts, F5 and F6 in deals) |
| `rules.py` | Stages, usual probabilities, `is_late`, `expected_cents`, `apply_stage_change`, column renumbering. No database or web imports apart from the connection passed in. |
| `timeline.py` | Merged deal and contact timelines, newest first, each entry once, with its kind; last activity per contact |
| `dashboard.py` | Figures, monthly revenue and won/lost series, pipeline band, funnel (reach per stage, share kept, value dropped, weakest step, win rate), follow-ups grouped, recent activity |
| `sample_data.py` | The fictional records of M3, with every date worked out from a given day, and full stage histories (M4) |
| `cli.py` | `counts` (for the seed prompt) and `seed`, run with `uv run python -m accountable.cli` |
| `routes/meta.py`, `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` | The routes in the spec's API table |

### Backend tests, `backend/tests/`

`conftest.py` (fresh temporary database and TestClient per test, a fixed today), and one file per area: `test_rules.py`, `test_expected_revenue.py`, `test_moves.py`, `test_records.py`, `test_deletes.py`, `test_validation.py`, `test_timeline.py`, `test_dashboard.py`, `test_funnel.py`, `test_sample_data.py`, `test_startup.py`, `test_security.py`.

### Frontend, `frontend/`

| File or folder | What it holds |
|---|---|
| `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `vitest.config.ts` | Vite on `localhost:5173`, `/api` proxied to `127.0.0.1:8000` (ports from env for tests), CORS off, `server.fs` limited to `frontend/` |
| `src/main.tsx`, `src/App.tsx` | Router, Query client, routes for the five sections, record pages and not-found |
| `src/theme/tokens.css`, `fonts.css`, `base.css` | Every color token from the spec, Fontsource imports, base type and focus ring |
| `src/lib/` | `api.ts` (fetch wrapper, error `detail`, connection-lost detection), `money.ts`, `dates.ts`, `search.ts` (case and accent folding), `useToday.ts`, `greeting.ts` |
| `src/api/` | TanStack Query hooks per record, the move and follow-up mutations with rollback |
| `src/components/` | `Shell` (the rail), `ConnectionBanner`, `DataTable`, `RecordPicker`, `ConfirmDelete`, `FormPanel`, `Chip`, `StageChip`, `Money`, `LoadFailed`, `EmptyState`, `NotFound` |
| `src/forms/` | Organization, contact, deal and activity forms with Zod schemas, plus the small "Add organization" form for the picker |
| `src/timeline/` | `Timeline`, `TimelineEntry`, `LogActivity` |
| `src/pipeline/` | `Board`, `Column`, `DealCard`, `totals.ts`, `reorder.ts` (pure move and rollback logic) |
| `src/dashboard/` | `Figures`, `RevenueChart`, `WonLostChart`, `PipelineBand`, `SalesFunnel`, `funnelGeometry.ts`, `SidePane`, `useSidePane.ts`, `FollowUps`, `RecentActivity`, `Summary` |
| `src/pages/` | `DashboardPage`, `PipelinePage`, `OrganizationsPage`, `ContactsPage`, `DealsPage`, `OrganizationPage`, `ContactPage`, `DealPage`, `NotFoundPage` |
| `src/**/*.test.ts(x)` | Vitest files beside the code they test (see Proof) |

### End to end, `e2e/`

`fixtures.ts` (per-worker servers and database, console and outside-request checks, a reseed helper), `start.spec.ts`, `records.spec.ts`, `data.spec.ts`, `pipeline.spec.ts`, `activities.spec.ts`, `dashboard.spec.ts`, `failures.spec.ts`, `quality.spec.ts`, `security.spec.ts`, `stress.spec.ts`.

## Foundation rules

Accountable will grow into a Business OS, moving to Supabase (Postgres and sign-in) and Render. These rules keep the MVP simple while leaving that path open. They apply to every phase.

1. **SQLite stays in `db.py`.** The foreign-key switch, the busy timeout, autoincrement ids and the first-start rename live there and nowhere else. Queries use SQLAlchemy Core expressions that work on Postgres too, with no SQLite-only functions such as `strftime` or `julianday`. Grouping by month, date arithmetic and similar work is done in Python on the rows a query returns. Moving to Postgres should then mean changing `db.py`, not searching through the queries.
2. **Code is grouped by area.** Each area has its own file in `routes/` and `schemas/` on the backend, and its own folder on the frontend where it has more than a page. `tables.py` stays one file, because the tables refer to each other. A new area later, such as invoices, adds files beside these instead of growing shared ones, which also keeps merges between features apart.
3. **No layers or frameworks of our own.** Routes query the database directly with SQLAlchemy Core. There's no repository layer, service layer, dependency-injection setup or base class for records. Organizations, contacts and deals look alike but follow different rules (D2, F4, S1), so each gets its own plain route file and form, with no generic CRUD router or form builder. Code is shared only once the same thing has been written twice, as with `DataTable` for three tables and `rules.apply_stage_change` for the board and the form.
4. **`today` is always passed in.** No rule reads the clock itself. The backend works out today once per request and passes it down, so it can later come from each user's time zone when the app is hosted.
5. **Nothing for features that aren't designed yet.** No `user_id` columns, roles, currency fields or settings tables. Every route sits under one `/api` router, so sign-in can later be added as one check in one place.

## Order of work

Nine phases, each ending with something that runs and with its tests passing under `npm test`. Each phase also ends with a quick check against the Foundation rules: `sqlite3`, `strftime` and raw `text(` appear nowhere outside `db.py`, and no generic CRUD router, form builder or base class has crept in. Write a phase's tests as part of that phase, not at the end. At the end of each phase, add a line to `docs/STATUS.md`. The owner makes the commits, and each phase end is a good point for one.

### Phase 1: skeleton and commands

1. Root `package.json` with the workspace, `pyproject.toml`, `uv.lock`, frontend `package.json` with the versions in the spec's Libraries table. Check each library's current docs before using it, especially React Router 8, Vite 8, Vitest 5, TanStack Table 9 and Zod 4.
2. `scripts/setup.mjs`, `servers.mjs`, `dev.mjs`, `test.mjs`.
3. A FastAPI app with only `GET /api/meta`, and a Vite app that shows the rail and a "Dashboard" heading using data from `/api/meta`.
4. `playwright.config.ts` on the installed Chrome channel (Q4) and `e2e/fixtures.ts`, with the console check that fails a test on any error or warning (Q2) and the outside-request check (C2), and one smoke test that opens the app.

**Done when:** `npm run dev` on a clean clone prints `Accountable is running at http://localhost:5173`, Ctrl+C stops both servers, a second `npm run dev` while one is running gives the port message, and `npm test` runs all four steps and passes.

### Phase 2: data model and rules

1. `db.py` and `tables.py`: foreign keys on, autoincrement ids, indexes, check constraint, busy timeout, write lock.
2. `rules.py`: usual probabilities, `is_late`, `expected_cents` with integer half-up rounding, `apply_stage_change`, renumbering.
3. `shared/expected-revenue-cases.json`.

**Done when:** `test_rules.py`, `test_expected_revenue.py` and `test_moves.py` pass, covering every row of the S1 table with today fixed.

### Phase 3: sample data, first start and seeding

1. `sample_data.py` building M3's records and stage histories from a given day.
2. First start in `main.py` and `db.py`: create under a temporary name, fill, rename. An existing database is never seeded on start, even if empty (M1).
3. `cli.py` and `scripts/seed.mjs`: counts, the `yes` prompt, `--yes`, safe while the app runs.

**Done when:** `test_sample_data.py` proves every line of M3 for seeding on an ordinary day, the 1st of a month and 31 Dec, `test_startup.py` proves an emptied database stays empty, and `npm run seed` asks, wipes only after `yes`, and a refresh of the running app shows the new data.

### Phase 4: the API

1. `schemas/`, one file per area plus `common.py`, with the F5 and F6 checks and plain-words errors.
2. Routes for organizations, contacts, deals, activities, delete previews, industries, timelines, `GET /pipeline` and `POST /deals/{id}/move`.
3. `timeline.py`.
4. Security in `main.py`: trusted hosts, JSON-only bodies, no CORS. Backend listens on `127.0.0.1` only.

**Done when:** `test_records.py`, `test_deletes.py`, `test_validation.py`, `test_timeline.py` and `test_security.py` pass. Every route in the spec's API table answers, with 404, 409 and 422 bodies holding a `detail` in plain words.

### Phase 5: dashboard data

1. `dashboard.py`: the four figures with this month's notes, the 12 monthly revenue and won/lost values (zeros for empty months), the band, the funnel with share kept, value dropped, weakest step and win rate, follow-ups grouped as overdue, next 7 days and a later count, and recent activity with future entries left out.
2. `GET /api/dashboard` returning all of it in one reply.

**Done when:** `test_dashboard.py` and `test_funnel.py` pass against small datasets with known answers, and the reply for the sample data arrives in well under 300ms.

### Phase 6: frontend foundation, tables, forms and deleting

1. Theme: `tokens.css` with every token, bundled fonts, base styles, focus ring.
2. Shell: the 76px Midnight rail from mockup 4, routes, N2 addresses, N4 not-found pages, N5 banner, N6 `LoadFailed` with **Try again**.
3. `lib/`: money, dates (`parseISO`, year dropped in the current year), accent-folding search, `useToday`.
4. `DataTable` on TanStack Table: search, sort with blanks last, 50 a page, URL state, empty and no-match states, Edit and Delete icon buttons.
5. The three table pages, with the Contacts status filter and counts, and the Late chip in Deals.
6. `FormPanel` and the four forms with Zod, server field errors on the same fields, save once, pickers with `cmdk`, **Add "Northwind"**, F4's contact and organization behavior, F7's live probability and date.
7. `ConfirmDelete` with the preview counts and the D2 block.

**Done when:** the Vitest files for `lib/`, `DataTable` and the deal form pass, and `records.spec.ts` and `data.spec.ts` pass.

### Phase 7: record pages, timelines and the pipeline

1. Organization, contact and deal pages (R1 to R5), with the stage dropdown on a deal's page.
2. `Timeline`, `LogActivity`, follow-up chips, tick and untick, edit and delete on activities only, **Show more** after 50.
3. Pipeline as mockup 4 shows it: stage-tinted columns, header totals, **Add deal** per column, cards with name, organization, contact, value, close date and probability meter, Late chip and tint.
4. dnd-kit with a 6px pointer start, the keyboard sensor and announcements, optimistic moves with rollback and a message on failure, P8's message after Won or Lost, `totals.ts` for instant figures, columns scrolling on their own.

**Done when:** `totals.test.ts` and `reorder.test.ts` pass, and `activities.spec.ts` and `pipeline.spec.ts` pass, including the keyboard drag.

### Phase 8: the dashboard

Build it to match mockup 4, checking each part with a screenshot side by side with `docs/mockups/4-workbench-plus-dashboard.png`.

1. `Summary` with the greeting for the time of day, and the figures panel with links (H1, H2).
2. `RevenueChart` on the Midnight panel: Recharts `monotone` line and fill, dashed current month marked "so far", best-month pill, line drawn in once over 600ms.
3. `WonLostChart`: side-by-side bars, key, paler current month.
4. `SalesFunnel` as a small SVG component, with the shape worked out in `funnelGeometry.ts` (bar widths with an 84px minimum, connectors, pills, weakest step, win rate, safe with zeros).
5. `PipelineBand` with its four-column key.
6. `SidePane` with `FollowUps` and `RecentActivity`, folding to the 84px strip over 200ms, state in `localStorage`, accessible button names, `aria-expanded` and focus moving (H7a). Ticking a follow-up done updates at once and rolls back on failure.
7. Empty states for every chart and list (H9) and a text summary for each chart (Q3).

**Done when:** the dashboard Vitest files pass, `dashboard.spec.ts` passes, and side-by-side screenshots at 1440×900, pane open and folded, match the mockup's layout, colors and type.

### Phase 9: hardening and the check by hand

1. `failures.spec.ts`, `quality.spec.ts`, `security.spec.ts` and `stress.spec.ts`. Fix what they find.
2. Run `npm test` from a clean clone with no `node_modules`, `.venv` or `data/`.
3. `docs/STATUS.md`: run instructions for someone non-technical, and copying `data/accountable.db` as the backup.
4. The check by hand (success criterion 8): use every section and action in Chrome at 1440×900 and 1280×720 with the console open, including a restart, a reset and a start with the network off. Compare each screen with mockup 4 and fix what differs. Then hand over to the owner.

**Done when:** `npm test` passes from a clean clone, the check by hand finds nothing left to fix, and `docs/STATUS.md` says the MVP is ready for the owner to try.

## Risks

Highest first. Each has what we'll do about it.

1. **Drag and drop with instant updates and rollback (P2, P4, P9).** Cross-column sorting in dnd-kit, the optimistic cache change, renumbering on the server and rolling back on failure all have to agree. Keep the move logic in `pipeline/reorder.ts` as pure functions and test it first. The server returns the deal and both columns' new order, and the client replaces its copy with that. Write the e2e drag test early in Phase 7, with `page.mouse` and several small moves. Check smoothness at 500 deals in the stress run, and switch to one `DragOverlay` if every card re-renders during a drag.
2. **The funnel's numbers (H6).** "Furthest stage reached" from stage history, skipped stages, moves backwards, lost deals and deals created at Won are easy to get wrong, and a wrong funnel looks fine. Work it out in one function in `dashboard.py`, from `stage_changes` only, and test every one of those cases with known answers before building the chart.
3. **Dates, time zones and "today".** Close and follow-up dates are plain dates, `occurred_at` is UTC, and "today", "this month" and "overdue" use the computer's local date. Mixing these causes off-by-one days near midnight and at month ends. The backend takes `today` as an argument everywhere and works it out once per request from local time. The frontend reads dates with `parseISO`, never `new Date("YYYY-MM-DD")`. Tests cover the 1st, the 31st, 31 Dec and times near midnight.
4. **Seeding while the app runs (C5).** `npm run seed` is a separate process, so the backend's write lock doesn't cover it, and SQLite can answer "database is locked". Set a busy timeout of several seconds on every connection, do the wipe and the inserts in one transaction, and test a seed while the backend is serving.
5. **The first start on Windows (M1).** Renaming the temporary database fails if any connection still holds it open. Close and dispose the temporary engine before renaming, and give the temporary file a name ending in `.db` (such as `accountable.creating.db`) so git ignores it. If a stale temporary file is found at start, delete it and start again.
6. **Processes on Windows.** Ctrl+C has to stop Uvicorn and Vite, and each Playwright worker has to stop its own servers, or orphaned processes hold the ports and the next run fails. `scripts/servers.mjs` kills the whole process tree (`taskkill /T /F` on Windows, the process group elsewhere) and is shared by `dev.mjs` and the fixtures.
7. **Console warnings fail every e2e test.** Recharts can warn about a zero-size container on first render, and React Router can warn about future flags. Give each chart a fixed height, render it only once its panel has a width, and set the router options the warnings ask for. Treat any new warning as a bug, not something to filter out.
8. **New major versions of libraries.** React Router 8, Vite 8, Vitest 5, TanStack Table 9 and Zod 4 differ from older examples. Read the current docs for each before writing code that uses it, and keep the versions pinned by `package-lock.json`.
9. **Layout at 1280×720 with the pane open.** The main column drops to about 800px, leaving under 400px each for the funnel and the won/lost chart. Check it in Phase 8. If it's cramped, the likely fix is to stack those two panels at that width, but that changes the chosen design, so ask the owner first.
10. **Being offline (C2).** Nothing may load from outside the computer after the first run, fonts included. Fonts come from Fontsource, `dev.mjs` uses `uv run --no-sync`, and every e2e test fails on a request to an outside address. Phase 9 includes a real start with the network off.
11. **Expected revenue matching in two places.** The board works out totals in the browser and the server does it in Python. Both use integer cents with the same half-up rounding, and both are tested against `shared/expected-revenue-cases.json`.
12. **Abstractions creeping in.** Three similar record types tempt a generic CRUD router or form builder, which makes each record's own rules harder to follow and change. Foundation rule 3 rules it out, and the end-of-phase check looks for it.
13. **SQLite habits leaking into queries.** SQLite accepts things Postgres doesn't, such as loose types in comparisons and its own date functions, so a query can pass every test now and break on Supabase. Foundation rule 1 keeps date work in Python, and `db.py` is the only file allowed to import `sqlite3`. A quick search for `sqlite3`, `strftime` and `text(` outside `db.py` at the end of each phase catches slips.
14. **Speed at the Q1 sizes.** Every list route returns every row. That's fine at 1,000 contacts, but last activity per contact and the dashboard need indexed queries, not one query per row. The stress run in Phase 9 checks the timings, and the indexes in the spec go in from Phase 2.

Decided against, so the build doesn't revisit them: migrations (the spec defers Alembic), server-side paging and search (the spec chose the browser), fractional positions for cards (renumbering is enough at this size), Recharts for the funnel (it can't draw the connectors and side labels), a separate follow-ups page (the intent has five sections), repository or service layers and a generic CRUD router (Foundation rule 3), and `user_id` columns or sign-in hooks before sign-in is designed (Foundation rule 5).

## Proof

`npm test` runs all of this and fails if any test fails. The tests use their own temporary databases, so they never touch `data/accountable.db`.

### Backend unit tests (pytest, a fresh temporary database each, today fixed)

| File | Proves |
|---|---|
| `test_rules.py` | Every row of the S1 table; S2's typed probability and close date winning; S3's hand-set probability kept until the next stage change; a reopened Won or Lost deal keeping its close date and showing as late; `is_late` false on the due date itself; no stage-change row for a move within a column; S5's contact status untouched |
| `test_expected_revenue.py` | `expected_cents` against every case in `shared/expected-revenue-cases.json`; open deals only in totals |
| `test_moves.py` | Moves within a column and between columns, to the top and the bottom; both columns renumbered from 0 with no gaps; a new deal and a deal moved from the form going to the top; the reply listing what else changed (P8) |
| `test_records.py` | Add, read, edit and list for each record; list extras (contact count, open deals, open value, last activity); industries in use; two records sharing a name; 404 for a missing record; a deleted id never reused |
| `test_deletes.py` | Every row of the Deleting table, and each preview's counts equal what the delete then does; 409 with the D2 message for an organization with only won or lost deals; D3's deal activities kept when the main contact is deleted |
| `test_validation.py` | Required fields; F5's email, website (with `https://` added), value and probability checks; F6's future close date on Won or Lost; the activity check constraint; 422 bodies with a message per field |
| `test_timeline.py` | Deal and contact timelines newest first; a contact's timeline taking in their deals' entries once each; entries moving when a deal's main contact changes; activities marked editable and stage changes not; `limit` and `offset` |
| `test_dashboard.py` | The four figures and their notes; monthly series with zero months; month boundaries and the current month; a won deal counted in the month of its close date, including after the date is edited; a reopened deal leaving revenue; follow-ups grouped and ordered (overdue oldest first, upcoming soonest first, the later count); recent activity limited to 10 with future entries left out; nothing divides by zero on an empty database |
| `test_funnel.py` | Reach per stage for a skipped stage, a deal moved backwards, a lost deal, a deal created at Won and a deal created more than 12 months ago; share kept; value dropped; the weakest step; the win rate; an empty funnel |
| `test_sample_data.py` | Every line of M3 when seeded on an ordinary day, on the 1st of a month and on 31 Dec; M4's full stage histories; M5's `.example` domains and 555-01xx numbers; the same content each time apart from dates |
| `test_startup.py` | A new database is created and seeded; an emptied database stays empty after a restart; an interrupted first start leaves no half-made database; foreign keys are on |
| `test_security.py` | A request with a foreign `Host` is refused; a non-JSON body is refused; no CORS headers are sent |

### Frontend unit tests (Vitest with Testing Library)

| File | Proves |
|---|---|
| `lib/money.test.ts` | `$48,000`, `$48,000.50` only with cents, shortened axis money (`$40k`, `$1.2M`) |
| `lib/dates.test.ts` | `22 Dec 2026`, year dropped in the current year, `14:05`, plain dates near midnight not shifting a day |
| `lib/search.test.ts` | Matches ignoring case and accents, across text columns and linked names |
| `lib/useToday.test.ts` | Rolls over at midnight and when the window is used again |
| `lib/greeting.test.ts` | Morning, afternoon and evening, and the "Nothing overdue" summary |
| `lib/api.test.ts` | An error from the backend reads as a failed request (N6); the dev server's plain-text error or a request that can't be sent reads as the backend being down (N5) |
| `pipeline/totals.test.ts` | Board and column totals against `shared/expected-revenue-cases.json`; Won and Lost left out of open totals |
| `pipeline/reorder.test.ts` | The optimistic move within and between columns, and the rollback restoring the exact order |
| `components/DataTable.test.tsx` | Search, sort ascending then descending with blanks last, 50 a page with the right count text, empty and no-match states |
| `forms/DealForm.test.tsx` | F7's live probability and close date when the stage changes, both overtypable; F4's organization and contact behavior; save once on a double click |
| `dashboard/funnelGeometry.test.ts` | Bar widths with the 84px minimum, connector shapes, the weakest step, the win rate, all zeros handled |
| `dashboard/useSidePane.test.ts` | Open by default, the choice stored in and read from `localStorage` |
| `dashboard/SidePane.test.tsx` | The fold button's names and `aria-expanded`, focus moving to the other button, the folded strip showing the overdue and next-7-days counts |

### End-to-end tests (Playwright Test, installed Chrome)

Every test fails on any console error or warning and on any request outside the computer. Each worker has its own servers and database.

| File | Proves |
|---|---|
| `start.spec.ts` | The app opens on the dashboard with sample data on every screen; the rail reaches all five sections; each address works after a refresh, back and forward (criterion 1; C1, C2, N1, N2, M1 to M5) |
| `records.spec.ts` | For organizations, contacts and deals: add, search, sort, edit and delete from the table; a deal can't be saved without an organization; **Add "Northwind"** in the picker; the Contacts status filter with search; each record page showing its linked records; the Late chip in Deals (criteria 2 and 3; T1 to T9, F1 to F11, D1 to D4, R1 to R5) |
| `data.spec.ts` | Changes kept after a refresh and after a backend restart; `npm run seed --yes` bringing back the sample data while the app runs (criterion 2; C3 to C5) |
| `pipeline.spec.ts` | Dragging to another column changes stage and probability, and the Deals table shows both; dragging to Won sets today's close date and shows P8's message; a drop higher or lower in its own column stays after a refresh; totals change as the card lands; **Add deal** in a column starts at that stage at the top; late cards stand out; one drag done by keyboard (criterion 4; P1 to P10, S1 to S5) |
| `activities.spec.ts` | Logging a note, call and email with a follow-up on a contact and a deal; newest first; a stage-change entry after a move; a deal's activity on its main contact's timeline; ticking done on the dashboard and on a timeline; edit and delete; stage changes not editable (criterion 5; A1 to A6, S4, H7) |
| `dashboard.spec.ts` | Figures match the data; winning a deal updates revenue, deals won, the charts and the funnel in the month of its close date; a new follow-up appears in the pane; the summary line; every headline figure's link; the pane folding and opening, keeping its state after a refresh, with the counts on the strip (criterion 6; H1 to H10, H7a) |
| `failures.spec.ts` | A missing record and a bad address (N4); the backend stopped, showing the banner (N5); a failed read showing **Try again** without zeros (N6); a failed save keeping the form open (F10); a form that can't load its lists (F11); a delete preview that can't load (D1); a failed move rolling back with a message (P4) |
| `quality.spec.ts` | Every control reachable by keyboard with a visible focus ring; AA contrast on each screen; a text summary for each chart; reduced motion making animations instant; the layout working at 1280×720 and 1440×900 (N3, Q3, P9) |
| `security.spec.ts` | A page from another origin can't read or change data; website links open with `rel="noopener noreferrer"`; saved text with HTML in it shows as text |
| `stress.spec.ts` | At 1,000 contacts, 500 deals and 5,000 activities: dashboard data under 300ms, a table opening under a second, a search keystroke under 100ms, a smooth drag. Runs last and alone (Q1). |

### Checked by hand

Success criteria 7 and 8 can't be proved by tests alone. In Phase 9 the agent uses every section and action in Chrome at 1440×900 and 1280×720 with the console open, including a restart, a reset and a start with the network off. It compares each screen with mockup 4 (dashboard open and folded, and the pipeline) and fixes what differs. Then the owner uses it and has the final say.
