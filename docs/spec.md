# Spec: Accountable

This file describes Accountable as it stands today: what it does (Part 1) and how it's built (Part 2). Read it first, before changing anything.

Each change to the product has its own folder, `docs/changes/<branch name>/`, with an `intent.md` saying what the change is for and a `plan.md` saying how it gets built. Once a change is finished, this file is updated to describe the product with that change in it. The stack is in `docs/TECH_STACK.md`, and the look follows the `brand` skill and mockup 4 (see [Design reference](#design-reference)).

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer, like a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections: the **Dashboard** (how sales are going at a glance, and what needs doing next), **Organizations** (the companies we do business with), **Contacts** (the people we deal with, including leads and customers), **Deals** (the potential sales) and the **Pipeline** (the deals as cards on a board, one column per stage). It keeps four kinds of record: organizations, contacts, deals and activities (a note, call or email logged on a contact or deal, optionally with a follow-up date).

### Who uses it

One salesperson, using Accountable on their own computer every day. No other systems are involved.

### Not in Accountable yet

Sign-in, user accounts or several users; a record of who did what; using it from anywhere but the computer it runs on; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

## Product decisions

### Decisions

1. **Six stages, five brand colors.** The four open stages keep the brand's order: New Sea Green, Qualified Marigold, Proposal Coral and Negotiation Cerulean. Won is Midnight and Lost is a quiet grey. Raspberry is kept for alerts only (late deals, overdue follow-ups, delete), so red always means "look at this". Stage colors never carry meaning alone: the stage's name always sits beside them.
2. **Small white text on Cerulean and Raspberry.** White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that small text needs. White text on those fills is used only bold and 14px or larger. Small text in those colors uses the darker text tokens in [Color tokens](#color-tokens).
3. **Fonts work offline.** The brand's fonts are bundled from Fontsource npm packages, not loaded from Google Fonts, because the app needs no internet connection. They are the same fonts.
4. **The funnel shows value that ever reached each stage**, for deals created in the last 12 months, using their stage history. The value sitting in each open stage now is shown separately, on the pipeline band.
5. **A contact's status is only ever set by hand.** Winning a deal doesn't make its contact a customer.
6. **A reopened deal keeps its close date.** Moving a won or lost deal back to an open stage gives it that stage's usual probability. Its close date is in the past, so it shows as late until someone sets a new one.
7. **Stage-change entries are read-only.** "Moved from Proposal to Negotiation" can't be edited or deleted, and goes only when its deal is deleted.
8. **Sample dates are relative to the day of seeding**, so a fresh copy always has 12 months of history, deals closing soon and follow-ups due this week.
9. **Dark mode is chosen by hand, and light is the default.** The app doesn't follow the device's own dark mode setting. The choice is kept in `localStorage`, like the dashboard pane, and light mode looks exactly as it did before dark mode was added, apart from the toggle.
10. **Dark mode follows the brand skill's dark surfaces.** The page is `#04232E`, panels and cards are black, and ink is Sea Mist. The rail stays Midnight in both modes. The revenue panel is Midnight in light mode and black in dark mode, like every other panel. Won's fill flips to Sea Mist with Midnight text, because Midnight hardly shows on black. Sea Green and Marigold are bright enough to be their own text color on black. Coral, Cerulean and Raspberry get lighter text tokens.

### Worth knowing

11. **There's no backup and no export.** Everything lives in one file, `data/accountable.db`. Deleting the folder, `git clean -x`, `npm run seed` or a lost laptop loses it all. `npm run seed` shows what will be lost and asks for `yes` first. `docs/STATUS.md` says that copying that file is the backup.
12. **No migrations.** The tables are created by SQLAlchemy's `create_all`, which doesn't change tables that already exist. A change to the tables means `npm run seed`, which wipes the data. Migrations (Alembic) come in with Supabase, or sooner if the tables change after real data goes in.
13. **Windows is the tested platform.** The same command is meant to work on Mac, Linux and Windows. Nothing is platform-specific, with every script in Node and no shell syntax, but Mac and Linux are unproven until someone tries them.
14. **Chrome is the tested browser.** The end-to-end tests use the installed Google Chrome. Edge shares its engine and should behave the same. Firefox and Safari aren't checked.
15. **The stable drag-and-drop package is quiet.** `@dnd-kit/core` 6.3.1 was last released in December 2024, but it is still the most used. Its successor, `@dnd-kit/react`, is at 0.5.4 and still before 1.0. Accountable uses the stable package.
16. **Lost's grey is faint against white** (2.25:1), so a Lost block or chip always carries the word "Lost" in Midnight, which reads at 5.36:1 on it. On black it reads well (9.32:1), and the word stays.
17. **Pipeline columns stand out from the dark page by hue only.** Each stage tint at 18% on black is about as light as `#04232E` (1.02 to 1.1:1), just as the light tints are about as light as the light page. The black cards on them are what carry the columns.

### Other calls

- A won or lost deal's close date can't be in the future, because its revenue would then be missing from the dashboard. An open deal's close date can be any date.
- A deal added straight into Won or Lost gets today's close date, and a "Created in Won" entry.
- The Won and Lost columns show their deal count and total value, but no expected revenue, because it would only repeat the value or show zero.
- A deal that changes stage from anywhere but the board goes to the top of its new column. So does a new deal.
- Values are US dollars and cents, stored as whole cents so totals are exact. Expected revenue is rounded to the nearest cent per deal, then added up.
- The organization picker in the deal and contact forms can add a missing organization without leaving the form, because a deal can't be saved without one.
- The deal form lists the chosen organization's contacts first, but any contact can be the main contact, because people change companies.
- An activity's contact or deal can't be changed once it's logged.
- A contact's timeline follows their deals: if a deal's main contact changes, its entries move to the new contact's timeline.
- The Stage column sorts in pipeline order, and the Status column sorts Lead, Qualified, Customer.
- Search, sort, filter and page are kept in the address, so the back button returns to the same view.
- Tables show 50 rows a page. Search and sort cover every row, not just the current page.
- The dashboard shows follow-ups overdue and due in the next 7 days, with later ones folded under "Later" with their count. There's no separate follow-ups page, so the app keeps its five sections.
- Overdue follow-ups list oldest first, and upcoming ones soonest first.
- The four headline figures cover the last 12 months, with this month's figure beside them as a note. There's no percentage change, because early in a month any percentage looks like a collapse.
- The only reset is back to the sample data. There's no `npm run empty`.
- The app is built to stay quick at 1,000 contacts, 500 deals and 5,000 activities (Q1). That's years of work for one salesperson.

---

# Part 1: Requirements

Nothing in [Not in Accountable yet](#not-in-accountable-yet) is built, and nothing is built for it in advance.

## Terms

| Term | Meaning |
|---|---|
| Today | The date on the computer running the app |
| Open deal | Stage is New, Qualified, Proposal or Negotiation |
| Closed deal | Stage is Won or Lost |
| Late deal | An open deal whose close date is before today. A deal due today isn't late. |
| Expected revenue | Value × probability, rounded half up to the nearest cent for each deal, then added up. Open deals only. |
| Month won | The calendar month of a Won deal's close date |
| Last 12 months | The current calendar month and the 11 before it |
| Overdue follow-up | Not done, with a follow-up date before today |
| Upcoming follow-up | Not done, with a follow-up date of today or later |
| Next 7 days | Today and the 6 days after it |
| Timeline entry | An activity or a stage change |

## App shell

- **N1.** A sidebar on every screen links to the five sections: Dashboard, Pipeline, Deals, Contacts and Organizations. The app opens on the Dashboard.
- **N2.** Every section and record has its own address (`/`, `/pipeline`, `/deals`, `/deals/42` and so on), so refresh, back and forward all work.
- **N3.** The app is designed for 1280px wide and up, in light mode and dark mode. There's no phone layout.
- **N4.** Opening a record that no longer exists, or an address that couldn't be one such as `/deals/abc`, shows "This deal no longer exists." (or contact, or organization) with a link back to its section. An unknown address shows "This page doesn't exist." with a link to the Dashboard. The sidebar stays in both cases.
- **N5.** If the backend can't be reached, a banner says "Can't reach Accountable. Check that it's still running." The app never shows a blank screen. The browser losing its internet connection doesn't count, because the backend is on the same computer.
- **N6.** If a screen's data can't be read for any other reason, including an unexpected error in the backend, the screen says so and offers **Try again**. What's already showing stays, and a failed read never shows zeros or an empty list as if they were real.
- **N7.** A **Dark mode** button at the foot of the rail switches the whole app between light and dark, straight away and without a reload. That covers every section and screen, the charts, the form panel, dialogs, pickers, menus, tooltips and messages. The app opens in light mode until the button is first pressed.
- **N8.** The app remembers the mode in `localStorage` (`accountable.theme`, `light` or `dark`), so it stays the way it was left after a refresh or a restart. It's applied before the first paint, so a reload in dark mode never flashes light. If `localStorage` can't be read or holds anything else, the app opens in light mode, and the button still works for that visit.

## Tables

- **T1.** Organizations, Contacts and Deals each have a search box, sortable column headings, an **Add** button, and Edit and Delete on every row. Clicking a row opens the record.
- **T2.** Search updates as you type, ignores case and accents, and matches any text column, including the names of linked records.
- **T3.** Clicking a heading sorts ascending, then descending, with an arrow showing which. Blank values sort last either way.
- **T4.** Search, sort, filter and page are kept in the address.
- **T5.** Tables show 50 rows a page, with the count shown, such as "51–100 of 148 contacts".
- **T6.** Contacts has a status filter (All, Lead, Qualified, Customer) with a count on each. It works together with search.
- **T7.** An empty table invites the first record: "No deals yet." with **Add deal**. A search with no matches says "No deals match "acme"." with **Clear search**.
- **T8.** A late deal shows a Late chip beside its close date in the Deals table.
- **T9.** Last activity is the date of the newest entry on that contact's timeline.

| Table | Columns | Default sort |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name A–Z |
| Contacts | Name, Status, Organization, Job title, Email, Phone, Last activity | Name A–Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Close date, earliest first |

## Adding and editing

- **F1.** Add and Edit open the same form in a side panel. The Add buttons on an organization's page and on a pipeline column fill in what they already know.
- **F2.** Errors appear under the field in plain words, such as "Enter a name." or "Choose an organization.", and the first field with an error gets focus.

| Record | Required | Optional | Defaults |
|---|---|---|---|
| Organization | Name | Website, Industry, Notes | |
| Contact | Name, Status | Organization, Email, Phone, Job title | Status: Lead |
| Deal | Name, Organization, Stage, Value, Close date | Main contact, Probability | Stage: New, or the column's stage. Probability: the stage's usual one. Close date: today if the stage is Won or Lost, otherwise blank. |
| Activity | Type, Description, When | Follow-up date | Type: Note. When: now. The contact or deal is the page it's logged on. |

- **F3.** Organization and contact pickers can be searched. The organization picker offers **Add "Northwind"** when nothing matches, which opens a small form over the current one and then selects the new organization.
- **F4.** In the deal form, choosing an organization lists its contacts first in the main contact picker. Choosing a contact first fills in their organization if it's still blank.
- **F5.** Email must look like an email address if given. Website must be an `http` or `https` address, and `https://` is added if it's left off. Value must be zero or more, with at most two decimal places. Probability must be a whole number from 0 to 100.
- **F6.** A won or lost deal's close date can't be after today.
- **F7.** Changing the stage in the deal form shows the new usual probability, and today's date for Won or Lost, straight away. Both can be overtyped before saving, and what's shown is what's saved.
- **F8.** Industry offers the industries already used, but any text can be typed.
- **F9.** Two records can share a name.
- **F10.** A save happens once, however quickly the button is pressed. If it fails, the panel stays open with what was typed and says why.
- **F11.** A form that can't read the lists it needs says so and doesn't open with an empty picker.

## Deleting

- **D1.** Delete always asks first, in a dialog that names the record, gives the real counts and says it can't be undone. If the counts can't be read, the dialog says so and won't delete.
- **D2.** An organization that has any deals, open, won or lost, can't be deleted. The dialog says why and offers only **Close**.

| Deleting | What happens | The dialog says |
|---|---|---|
| Organization with no deals | Its contacts stay, with no organization | "Delete Northwind Traders? Its 4 contacts will stay, with no organization. This can't be undone." |
| Organization with deals | Not allowed | "Northwind Traders has 3 deals, so it can't be deleted. Move them to another organization or delete them first." |
| Contact | Their deals stay, with no main contact. Activities logged on the contact are deleted. | "Delete Maria Lopez? Their 2 deals will stay, with no main contact, and their 5 activities will be deleted. This can't be undone." |
| Deal | Its activities and stage history are deleted. If it was won, its revenue leaves the dashboard. | "Delete Website redesign? Its 6 activities will be deleted. This can't be undone." |
| Activity | It's removed from every timeline and from the dashboard | "Delete this call from 12 Dec 2026? This can't be undone." |

- **D3.** Activities logged on a deal stay when its main contact is deleted, because they belong to the deal.
- **D4.** After deleting from a record's own page, the app returns to that section's table.

## Stage changes

- **S1.** These rules apply however a stage changes: on the board, in the deal form or on the deal's page.

| Move | Probability | Close date | Timeline |
|---|---|---|---|
| To an open stage | The new stage's usual one | Unchanged | New entry |
| To Won | 100% | Today | New entry |
| To Lost | 0% | Today | New entry |
| From Won or Lost to an open stage | The new stage's usual one | Unchanged, so it's late if in the past | New entry |
| Within the same column | Unchanged | Unchanged | No entry |

- **S2.** In the deal form, a probability or close date typed in the same save as the stage change wins over the rules above.
- **S3.** A probability set by hand stays until the stage next changes.
- **S4.** The entry reads "Moved from Proposal to Negotiation". A new deal gets "Created in New" (or its stage). Entries appear on the deal's timeline, on its main contact's timeline and in the dashboard's recent activity.
- **S5.** A stage change never changes the contact's status.

| Stage | Usual probability |
|---|---|
| New | 10% |
| Qualified | 25% |
| Proposal | 50% |
| Negotiation | 75% |
| Won | 100% |
| Lost | 0% |

## Activities and timelines

- **A1.** Every contact page and deal page has a **Log activity** form at the top of its timeline. An activity relates to one contact or one deal, never both.
- **A2.** Activities can be edited and deleted from any timeline they appear on. Stage-change entries can't.
- **A3.** A follow-up can be ticked done on a timeline or on the dashboard, and unticked on a timeline. Once done, it leaves the dashboard but stays on its timeline, marked done.
- **A4.** Timelines are newest first. Each entry shows its type, when it happened, its description, any follow-up and its state, and, on a contact's timeline, the deal it came from.
- **A5.** Timelines show 50 entries at first, with **Show more** until the end.
- **A6.** A follow-up chip reads "Follow up 24 Dec": grey when upcoming, Raspberry with "Overdue" when overdue, and ticked when done.

| Timeline on | Shows |
|---|---|
| Deal | Its activities and stage changes |
| Contact | Their own activities, plus the activities and stage changes of deals where they are currently the main contact, each entry once |
| Organization | No timeline |

## Record pages

- **R1.** An organization's page shows its details and notes, its contacts and its deals (stage, value, close date). It has **Add contact** and **Add deal** buttons that fill in the organization.
- **R2.** A contact's page shows their details, status and organization, the deals where they're the main contact, and their timeline.
- **R3.** A deal's page shows its name, organization, main contact, stage, value, probability, expected revenue and close date, a Late chip if it's late, and its timeline. The stage can be changed right there from a dropdown, following S1.
- **R4.** Each page has **Edit** and **Delete**.
- **R5.** The contacts and deals listed on these pages are short linked lists, not tables, so T1 doesn't apply to them.

## Pipeline

- **P1.** One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **P2.** Dragging a card to another column changes its stage, following S1. Dragging within a column changes its place. A card can be dropped at any position, and stays there after a refresh and a restart.
- **P3.** Above the board: the total value and expected revenue of open deals. Each open column shows its deal count, total value and expected revenue. Won and Lost show their count and total value.
- **P4.** All figures change the moment a card lands, before the server replies. If the save fails, that card goes back to where it was and a message says so. Other moves still being saved stay where they were dropped.
- **P5.** A card shows the deal's value, name, organization, main contact, probability and close date. Clicking it opens the deal.
- **P6.** A late card has a Late chip and a pale Raspberry tint across the whole card.
- **P7.** Each column has **Add deal**, which opens the form at that stage. The new deal goes to the top of the column.
- **P8.** After a drop on Won or Lost, a message says what else changed: "Marked as Won. Close date set to today, probability 100%."
- **P9.** Cards can be moved with the keyboard: Tab to a card, Space to pick it up, arrow keys to move, Space to drop, Escape to cancel. A screen reader hears where the card is.
- **P10.** Each column scrolls by itself. The page header and the column headers stay in place.

## Dashboard

- **H1.** A one-line summary opens with a greeting for the time of day ("Good morning.", "Good afternoon." or "Good evening.") and says what needs attention, such as "6 follow-ups overdue and 4 deals running late." When nothing does, it says "Nothing overdue. Here's where sales stand."
- **H2.** Four headline figures, each linking to where the detail lives:

| Figure | Note beside it | Links to |
|---|---|---|
| Revenue won, last 12 months | This month's revenue won | Deals, sorted by close date |
| Deals won, last 12 months | Deals won this month | Deals, sorted by close date |
| Open pipeline (value of open deals) | Number of open deals | Pipeline |
| Expected revenue | As a percentage of the open pipeline | Pipeline |

- **H3.** A **line chart** shows revenue won per month over the last 12 months, months with no wins shown as zero. The current month is marked "so far".
- **H4.** A **bar chart** shows deals won and deals lost per month over the same months, side by side.
- **H5.** A **pipeline band** shows the four open stages as blocks sized by their value, each with its name, value and deal count. It links to the Pipeline.
- **H6.** A top-down **sales funnel** shows how much value reached each stage, from New down to Won, for deals created in the last 12 months. A deal counts at every stage up to the furthest one it has been in, even if it skipped some, and moving back doesn't remove it. A won deal counts at every stage. A lost deal counts up to the furthest open stage it reached. Lost isn't on the funnel. Between stages, the share carried forward is shown, such as "62% reach Proposal", along with the value that dropped out at that step. The step with the lowest share is marked "weakest step". Above the funnel, the share of the New value that was won is shown, such as "35% of the value that entered New was won".
- **H7.** **Follow-ups** lists overdue follow-ups first, then those due in the next 7 days, then a folded "Later (5)" group. The overdue group shows its first 4 and the next 7 days its first 3, each with **Show N more** for the rest, while their headings count the whole group. Each follow-up shows its description, date, a link to its contact or deal, and a tick box to mark it done. The heading shows how many are overdue. Follow-ups and Recent activity sit together in a pane on the right of the dashboard (see [Dashboard](#dashboard-1) under Screens).
- **H7a.** The right pane can be folded to a thin strip and opened again with one button. Folded, it still shows the number overdue (Raspberry) and the number due in the next 7 days, and the charts widen to fill the space. The app remembers the choice in `localStorage`, so the pane stays the way it was left after a refresh or a restart. The button has an accessible name ("Hide follow-ups" or "Show follow-ups") and `aria-expanded`, and focus moves to the other button when it's pressed.
- **H8.** **Recent activity** lists the 10 newest timeline entries, leaving out anything dated in the future. It shows the first 6, with **Show all** for the rest. Each links to its contact or deal.
- **H9.** Every chart and list has a designed empty state, and nothing divides by zero.
- **H10.** Each question in [The problem](#the-problem) can be answered within two clicks of the dashboard: which companies we deal with, who our contacts are, what's in the pipeline, what happened last with a customer, and what needs doing next.

## Sample data

- **M1.** A database that's just been created is filled with sample data. A database emptied by hand stays empty after a restart.
- **M2.** Sample dates are worked out from the day of seeding (decision 8).
- **M3.** The content is fictional, realistic and the same each time apart from dates, in these amounts:

| Record | About | Must include |
|---|---|---|
| Organizations | 16 | At least 6 industries: software, manufacturing, healthcare, retail, logistics, finance, education |
| Contacts | 50 | About 20 leads, 14 qualified and 16 customers, with 3 who have no organization |
| Deals | 60 | 26 open across all four open stages, at least 4 of them late, and some closing in each of the next 3 months |
| | | 24 won and 10 lost across the last 12 months, with a win in every month, more in recent months, and at least 1 win this month even when seeded on the 1st |
| Activities | 180 | All three types, at least 6 overdue follow-ups, at least 8 due in the next 7 days, some later, and 10 done |

- **M4.** Every sample deal has a full stage history, so timelines and the funnel look right from the start.
- **M5.** Emails and websites use the reserved `.example` domain, such as `maria.lopez@northwind.example`, so nothing points at a real company. Phone numbers use the 555-01xx range set aside for fiction.

## Running and keeping data

- **C1.** `npm run dev` is the one documented command. With Node 24 or later and uv installed, it installs what's missing, starts the app and prints its address. It works the same on Mac, Linux and Windows.
- **C2.** After the first run, the app starts and works with no internet connection. It loads nothing from outside the computer, fonts included.
- **C3.** Every change survives a browser refresh and a restart.
- **C4.** `npm run seed` resets to the sample data. It shows how many of each record will be lost and goes ahead only if `yes` is typed.
- **C5.** `npm run seed` is safe to run while the app is running. A refresh shows the result.

## Quality

- **Q1.** At 1,000 contacts, 500 deals and 5,000 activities: the dashboard's data arrives in under 300ms, a table opens in under a second, a search keystroke updates within 100ms, and dragging a card stays smooth.
- **Q2.** No errors or warnings in the browser's console, on any screen.
- **Q3.** Every control can be reached by keyboard, with a visible focus ring. Text meets WCAG AA contrast in both modes. Each chart has a text summary for screen readers. Animations respect the system's reduced motion setting.
- **Q4.** Chrome is the supported browser.

---

# Part 2: Design

## Architecture

```
Browser                      http://localhost:5173
  React app  --- /api --->   Vite dev server on 127.0.0.1:5173 (proxies /api)
                                   |
                             FastAPI + Uvicorn on 127.0.0.1:8000
                                   |
                             SQLAlchemy Core
                                   |
                             data/accountable.db (SQLite)
```

The browser only talks to one address, so the backend needs no cross-origin setup. The backend owns every rule (stages, deletes, dashboard figures). The frontend repeats only the board totals, so they can change before the server replies.

### The repo

```
package.json, package-lock.json   root scripts; frontend/ is an npm workspace
pyproject.toml, uv.lock           the backend as an installable package
playwright.config.ts
lefthook.yml                      the pre-commit hook: format the staged files, then lint, types and gitleaks
.github/workflows/ci.yml          CI on every push: gitleaks first, then npm run check:quick (no end-to-end tests)
.claude/hooks/
  check-on-stop.mjs               Claude Code Stop hook: npm run check:quick, failures sent back once
  protect-env.mjs                 Claude Code PreToolUse hook: refuses any edit to .env
shared/
  expected-revenue-cases.json     cases read by both the pytest and Vitest suites
scripts/
  setup.mjs                       checks Node and uv, installs if needed (Node built-ins only)
  servers.mjs                     starts the backend and Vite, shared by dev.mjs and the end-to-end tests
  dev.mjs                         npm run dev
  seed.mjs                        npm run seed, with the yes prompt
  steps.mjs                       runs a list of steps, then a pass/fail summary, for test.mjs and check.mjs
  test.mjs                        npm test: type checks (tsc, ty), pytest and Vitest with coverage, Playwright
  check.mjs                       npm run check: formatting, lint, complexity, secrets scan, then npm test
  gitleaks.mjs                    the secrets scan, with a pinned gitleaks downloaded once and checked
backend/accountable/
  main.py                         app, trusted hosts, JSON-only check, error handlers, routers, startup seeding
  db.py                           engine, foreign keys on, write lock, database path, create tables
  deps.py                         what each request needs: the connection, today, now and this computer's time zone
  tables.py                       SQLAlchemy Core tables
  schemas/                        Pydantic request and reply models, one file per area to match routes/, plus common.py for money and error messages
  rules.py                        stages, usual probabilities, late, expected revenue, apply_stage_change, moves
  timeline.py                     merged timelines and last activity
  dashboard.py                    dashboard figures and the funnel
  sample_data.py                  sample records, dated from a given day
  cli.py                          the seed command
  routes/                         meta, organizations, contacts, deals, activities, pipeline, dashboard
backend/tests/
frontend/
  index.html                      links tokens.css and base.css, with a small inline script that applies the saved mode before the first paint
  vite.config.ts, vitest.config.ts, tsconfig.json
  src/
    main.tsx, App.tsx             routes, the query client and the shell
    theme/                        tokens.css (light and dark values), fonts.css, base.css, useTheme.ts
    lib/                          api client, money and date formatting, search, greeting, useToday
    api/                          TanStack Query hooks and the API's types
    components/                   Shell, ThemeToggle, ConnectionBanner, DataTable, RecordPicker, ConfirmDelete, FormPanel, Chip, Money, LoadFailed, EmptyState, NotFound
    forms/                        organization, contact, deal and activity forms, and the small Add organization form
    timeline/                     Timeline, TimelineEntry, LogActivity, FollowUpChip
    pipeline/                     Board, Column, DealCard, totals.ts, reorder.ts, messages.ts
    dashboard/                    Summary, Figures, RevenueChart, WonLostChart, PipelineBand, SalesFunnel, SidePane, FollowUps, RecentActivity
    pages/                        one file per screen
e2e/                              Playwright tests
data/                             created on first run; *.db is git-ignored
docs/
  spec.md                         this file
  TECH_STACK.md, STATUS.md, REVIEW.md, IMPROVE.md
  changes/<branch name>/          intent.md and plan.md for each change
  mockups/                        the design mockups
```

`rules.py` has no database or web code in it, so every rule can be unit tested with a fixed "today".

## Libraries

Versions were checked on npm on 22 Dec 2026. Several are recent major versions, so check their current docs rather than relying on memory, especially React Router 8, Vite 8, Vitest 5, TanStack Table 9 and Zod 4.

| Job | Library | Version |
|---|---|---|
| UI, build | React, Vite, TypeScript, `@vitejs/plugin-react` | 19.3, 8.4 |
| Pages | React Router | 8.5 |
| Server data | TanStack Query | 5.108 |
| Tables | TanStack Table | 9.3 |
| Charts | Recharts | 3.11 |
| Drag and drop | `@dnd-kit/core`, `@dnd-kit/sortable` | 6.3, 10.0 |
| Dialogs, menus, popovers | `radix-ui`. Stage and status use the browser's own dropdown, which is keyboard and screen-reader friendly with no extra code | 1.9 |
| Searchable pickers | `cmdk` inside a Radix Popover, because Radix has no combobox | 1.1 |
| Forms | React Hook Form, Zod, `@hookform/resolvers` | 7.94, 4.6, 7.0 |
| Dates | date-fns | 4.4 |
| Messages | Sonner | 2.0 |
| Icons | lucide-react | 1.95 |
| Fonts | `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono` | 5.3 |
| Styling | CSS Modules, with the brand as CSS custom properties in `tokens.css` | built into Vite |
| Running both servers | concurrently | 10.1 |
| Backend | FastAPI, Uvicorn, SQLAlchemy 2 (Core), Pydantic 2 | |
| Tests | Vitest, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, pytest, httpx2 (Starlette 1.11's TestClient needs it in place of httpx), `@playwright/test` | 5.1, 1.66 |

## Data model

Every table has `id` (integer key, never reused) and `created_at`, and all but `stage_changes` have `updated_at`.

**organizations**

| Column | Type | Notes |
|---|---|---|
| name | text | required |
| website, industry, notes | text | optional |

**contacts**

| Column | Type | Notes |
|---|---|---|
| name | text | required |
| email, phone, job_title | text | optional |
| organization_id | foreign key | optional; `ON DELETE SET NULL` |
| status | text | `lead`, `qualified` or `customer` |

**deals**

| Column | Type | Notes |
|---|---|---|
| name | text | required |
| organization_id | foreign key | required; `ON DELETE RESTRICT`, which is what blocks D2 |
| main_contact_id | foreign key | optional; `ON DELETE SET NULL` |
| stage | text | one of the six stages |
| value_cents | integer | 0 or more |
| probability | integer | 0 to 100 |
| close_date | date | expected if open, actual if closed |
| position | integer | place in its column, 0 at the top |

**activities**

| Column | Type | Notes |
|---|---|---|
| type | text | `note`, `call` or `email` |
| contact_id | foreign key | `ON DELETE CASCADE` |
| deal_id | foreign key | `ON DELETE CASCADE` |
| description | text | required |
| occurred_at | datetime | stored in UTC |
| follow_up_date | date | optional |
| follow_up_done | boolean | false by default |

A check constraint makes sure exactly one of `contact_id` and `deal_id` is set.

**stage_changes**

| Column | Type | Notes |
|---|---|---|
| deal_id | foreign key | `ON DELETE CASCADE` |
| from_stage | text | blank for the "Created in" entry |
| to_stage | text | |
| changed_at | datetime | stored in UTC |

Stage changes get their own table because they aren't activities. They have no type or description, can't be edited, and give the funnel its history.

Notes:

- **Foreign keys:** SQLite turns these off by default. They're turned on for every connection in a SQLAlchemy `connect` event, without raw SQL: `dbapi_connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)` on Python 3.12.
- **Ids:** created with SQLite's `AUTOINCREMENT` (`sqlite_autoincrement=True`), so a deleted record's id is never given to a new one and an old address can't open a different record.
- **Indexes:** on every foreign key, `deals (stage, position)`, `activities (occurred_at)`, `activities (follow_up_date)` and `stage_changes (changed_at)`.
- **Dates:** close dates and follow-up dates are plain dates with no time. In the frontend, they're read with date-fns `parseISO`, because `new Date("2026-12-22")` reads as UTC midnight and can show the day before.
- **Usual probabilities:** live in `rules.py` only. The frontend reads them from `GET /api/meta`.
- **New database:** the first start creates the database as `accountable.creating.db`, then renames it once the tables and sample data are in, so an interrupted first start can't leave an empty database behind. An existing database is never seeded.

## Backend rules

`rules.apply_stage_change(conn, deal, new_stage, today, given)` is the one place a stage changes. Both the deal update and the board move call it. It runs inside the request's transaction, so a failure leaves nothing half done:

1. If the stage hasn't changed, do nothing more.
2. Add a `stage_changes` row.
3. Set the probability to the new stage's usual one, unless `given` has one (S2).
4. On Won or Lost, set the close date to today, unless `given` has one.
5. Put the deal at the top of the new column, unless `given` has a place.

- **Today, now and the time zone** come from `deps.py`, once per request, and are passed down. Rules never read the clock or the time zone themselves, so tests can fix them.
- **The funnel's window** starts at local midnight on the first day of the last 12 months, turned into UTC to compare with creation times.
- **Moves** renumber the target column (and the source column if different) in the same transaction. With a few hundred deals at most, renumbering is quick and simple, and no fractional positions are needed.
- **Delete preview** counts linked records with the same queries the delete uses, so the dialog's numbers are the ones that happen.
- **Organization delete** checks for deals first and returns 409 with the D2 message. The `RESTRICT` key is the backstop.
- **Seeding** deletes every row in one transaction and inserts the sample data, leaving the file and tables in place, so it's safe while the app is running.
- **Writes** are serialized with one lock in `db.py` and `BEGIN IMMEDIATE`, so two quick moves can't renumber a column at the same time. A busy timeout covers `npm run seed` writing from another process.

## API

All routes are under `/api` and use JSON. Validation errors return 422 with a message for each field. A missing record returns 404. A blocked delete returns 409. A request body that isn't JSON returns 415. An unexpected error returns 500 with "Something went wrong. Try again.", so the frontend shows its failed-read message (N6) rather than the connection-lost banner (N5). Every error body has a `detail` in plain words that the frontend can show as it is. Money goes over the wire as `value`, a number of dollars with up to two decimals, and is converted to cents in the backend.

| Method and path | Purpose |
|---|---|
| `GET /meta` | Stages in order with their usual probabilities, statuses, activity types, today's date |
| `GET /organizations` | Every row, with contact count, open deal count and open value |
| `POST /organizations` | Add |
| `GET /organizations/{id}` | One record with its contacts and deals |
| `PATCH /organizations/{id}` | Edit the fields sent |
| `DELETE /organizations/{id}` | Delete, or 409 if it has deals |
| `GET /organizations/{id}/delete-preview` | Counts for the dialog, and whether delete is allowed |
| `GET /organizations/industries` | Industries in use, for the suggestions |
| `GET /contacts`, `POST`, `GET/PATCH/DELETE /contacts/{id}` | The same set, with last activity in the list |
| `GET /contacts/{id}/delete-preview` | Deal and activity counts |
| `GET /contacts/{id}/timeline?limit&offset` | The contact's timeline |
| `GET /deals`, `POST`, `GET/PATCH/DELETE /deals/{id}` | `PATCH` calls `apply_stage_change` when the stage changes |
| `GET /deals/{id}/delete-preview` | Activity count |
| `GET /deals/{id}/timeline?limit&offset` | The deal's timeline |
| `POST /deals/{id}/move` | Body: `stage`, `index` (its place in the column). Returns the deal and what else changed, for P8. |
| `GET /pipeline` | Every deal grouped by stage in position order |
| `POST /activities` | Add, with `contact_id` or `deal_id` |
| `PATCH /activities/{id}` | Edit, including ticking a follow-up done |
| `DELETE /activities/{id}` | Delete |
| `GET /dashboard` | Everything on the dashboard in one reply: figures, monthly series, band, funnel, follow-ups, recent activity |

The list routes return every row, and the tables search, sort and page in the browser. At the Q1 sizes that's small and fast, and it makes the search box feel instant. A timeline merges activities and stage changes in the backend, sorts them newest first and marks each entry's kind, so the frontend knows which ones get Edit and Delete.

## Frontend

- **Data:** TanStack Query holds all server data and refetches when the window regains focus. After any write, everything is invalidated. With one user and this little data, that's simple and hard to get wrong. Queries and saves always run, even when the browser says it's offline (`networkMode: "always"`), because the backend is on the same computer (C2).
- **Errors:** a reply that isn't JSON, or no reply at all, means the backend can't be reached and shows the banner (N5). It goes as soon as a good reply arrives. A JSON error is shown where it happened (N6, F10).
- **Today:** the page can stay open for days, so anything that depends on the date (late, overdue, "this month") uses a `useToday` hook. It checks the clock every minute and when the window is used again. The dashboard refetches when the day changes.
- **Instant updates:** only the pipeline move and the follow-up tick change the screen before the server replies, and both roll back on failure (P4). A failed move puts back only its own card. A drop cancels any board refetch already on its way, the board doesn't refetch on focus while a move is saving, and after a failure it refetches only once no other move is saving.
- **Board totals:** worked out in the browser from the deals, so they change as a card lands. `pipeline/totals.ts` uses the same rounding as `rules.py`, and both are tested against `shared/expected-revenue-cases.json`.
- **Dragging:** a pointer must move 6px before a drag starts, so a click still opens the deal. dnd-kit's keyboard sensor and its screen reader announcements give P9. Cards are memoized so dragging stays smooth at 500 deals.
- **URL state:** table search, sort, filter and page are read from and written to the query string.
- **Forms:** one Zod schema per record checks the form. The backend checks again, and its field errors are shown on the same fields.
- **Mode:** the mode is a `data-theme` attribute on `<html>`, `light` or `dark`. `tokens.css` gives every token its light value on `:root` and its dark value on `:root[data-theme="dark"]`, and sets `color-scheme` to match, so the browser's own dropdowns, date pickers and scrollbars follow too. Nothing outside `tokens.css` names a color. CSS Modules, the Recharts props and the funnel's SVG all use `var(--token)`, so switching mode is one attribute change with no re-render of the charts. The inline script in `index.html` reads `accountable.theme` and sets the attribute before the page draws, and `index.html` links `tokens.css` and `base.css` itself rather than `main.tsx` importing them, so a dark reload doesn't flash white while the JavaScript loads. `useTheme` keeps it, `localStorage` and the button in step. Sonner's messages are styled from the tokens through Sonner's own CSS variables, so they need no `theme` prop. No new packages are needed.

## Screens

The screens below are described in light mode. Dark mode keeps every layout, size and font, and changes only the colors, each to its token's dark value (see [Color tokens](#color-tokens)). So "a white panel" here means `--panel`, which is black in dark mode. Where dark mode differs in more than color values, it says so.

### Shell

A narrow Midnight rail, 76px wide, floats on the page with 12px of space around it and a 16px radius, so there's no line down the edge of the page. At the top is the Accountable mark: a 40px Sea Green rounded square with a Midnight "A", with the full name as its accessible label. Below it are the five sections, each a lucide icon (20px) above a label in Instrument Sans 11/500, Sea Mist: Dashboard (`layout-dashboard`), Pipeline (`columns-3`), Deals (`handshake`), Contacts (`users`), Organizations (`building-2`, with the label split as "Organi-zations"). The current section has a Sea Green tint behind it (16%), a Sea Green icon and a white label. Today's date sits at the foot of the rail in JetBrains Mono 11px, Sea Mist, on two lines.

Just above the date is the **Dark mode** button (N7): a 40px round icon button with a 20px lucide icon in Sea Mist, `moon` in light mode and `sun` in dark mode. Its accessible name is always "Dark mode", with `aria-pressed` set to `true` in dark mode, and it shows "Dark mode" as a tooltip on hover. It has the same hover tint and focus ring as the section links: the usual 2px ring with a 2px offset, in Sea Green rather than Cerulean, which hardly shows on Midnight. The rail is Midnight in both modes, so the button looks the same in either. It doesn't move anything else on the rail.

The content area has 28px padding. Each page starts with its title and its main action on one line.

### Dashboard

This follows mockup 4. At 1440×900 with the pane open, the figures, the revenue chart and the overdue follow-ups are visible without scrolling. The main column scrolls, and the pane scrolls by itself.

```
+----+  Dashboard                                           +-----------------------+
| A  |  Good morning. 6 follow-ups overdue and 4 deals      | Follow-ups (6 overdue)[>|
|    |  running late.                  (Instrument Serif)   |                       |
|Dash|  +-------------------------------------------------+ | Overdue             6 |
|Pipe|  | Revenue won   Deals won   Open pipeline Expected| | [ ] Chase order  8 Dec|  pink tint
|Deal|  | $1,284,500    24          $1,040,000   $321,000 | | [ ] Send quote  12 Dec|
|Cont|  | This month..  This month  26 open deals 31% of..| | Show 2 more           |
|Orgs|  +-------------------------------------------------+ | Next 7 days         5 |
|    |  +=================================================+ | [ ] Contract    22 Dec|
|    |  || Revenue won by month           Jan to Dec 2026|| | Later (5)             |
|    |  || This month so far $96,000 · Best month $183,000|| |                       |
|    |  ||        Midnight panel, Sea Green line and fill || | Recent activity       |
|    |  ||   ___/~~\__/~~~~\___/~~~~~~( $183,000 ). so far|| | (>) Moved from ...    |
|    |  +=================================================+ | (c) Walked through ...|
|    |  +------------------------+ +----------------------+ | (e) Sent onboarding   |
|    |  | Sales funnel           | | Deals won and lost   | |                       |
|    |  | 35% of New value won   | |          Won  Lost   | |                       |
|    |  |  [####  New  ####]  $2.96M | ||  || ||  || ||   | |                       |
|    |  |   (78% reach Qual) -$650k  | won and lost side | |                       |
|    |  |   [## Qualified ##] $2.31M | by side per month | |                       |
|    |  |      ...   [Won]   $1.04M  | J F M ... N D     | |                       |
|22  |  +------------------------+ +----------------------+ |                       |
|Dec |  +-------------------------------------------------+ |                       |
|2026|  | Open pipeline [New|Qualified    |Prop|Neg]       | |                       |
+----+  +-------------------------------------------------+ +-----------------------+
```

The main column holds, top to bottom: the summary line, the four figures on one white panel, the revenue chart on the revenue panel at full width, the sales funnel and the won and lost chart side by side, and the open pipeline band. Panels have 14px gaps. The figures panel has four columns: label in 13/600 muted ink, figure in JetBrains Mono 28/500, note in 13/400 muted ink with its number in JetBrains Mono.

The **revenue panel** is `--feature`, Midnight in light mode and black in dark mode, with a white heading, and a note under it in Sea Mist: "This month so far $96,000 · Best month November $183,000". The best month is marked on the line with a Sea Green pill holding its value. The value axis uses round steps with room above the top month, such as $0, $100k and $200k, with grid lines only at those steps.

The **right pane** is a white panel 360px wide, floating with 12px of space like the rail, and as tall as the window. It holds Follow-ups (heading 18/600, a Raspberry tint chip with the overdue count, and the fold button on the right), showing the first 4 overdue and the first 3 for the next 7 days (H7), then Recent activity with its 6 newest entries and **Show all** for the rest (H8). Overdue follow-ups sit on a `--late-tint` block each, with the date in `--alert-text`. Folded, the pane becomes an 84px strip holding the open button, a `--danger` circle with the overdue count over the word "overdue", a pale circle with the count for the next 7 days, and "Follow-ups" written upwards. The fold slides over 200ms.

The pane appears on the dashboard only. Other pages use the full width.

### Tables

```
Deals                                                         [+ Add deal]
+---------------------------------------------------------------------------+
| [Search deals...]                                       1–50 of 60 deals  |
|                                                                           |
| Name            Organization    Main contact   Stage        Close date ▲  |
| Website redesign Northwind      Maria Lopez    (Proposal)   18 Dec Late (e)(x)|
| ERP rollout      Harbor & Pine  None           (New)        9 Jan       (e)(x)|
|   (e) Edit and (x) Delete are icon buttons at the end of every row        |
|                                                     [< Prev] [Next >]    |
+---------------------------------------------------------------------------+
```

The search box, count and table sit on one white panel. Rows are 44px high, separated by space and a hover tint, not lines. Edit and Delete are icon buttons at the end of each row, always visible, with labels for screen readers. Money and dates are right-aligned in JetBrains Mono. Contacts adds the status segments beside the search box. So the tables fit at 1280px, text wraps between words, and emails and websites are cut short with the full text on hover.

### Record pages

```
< Deals
Website redesign   (Proposal)  Late                     [Edit] [Delete]
+----------------------------+  +------------------------------------------+
| Details                    |  | Timeline                                 |
| Organization  Northwind    |  | [Note|Call|Email]  What happened?        |
| Main contact  Maria Lopez  |  | When [22 Dec 14:05]  Follow up [      ]  |
| Stage         [Proposal v] |  |                          [Log activity]  |
| Value         $36,000      |  |------------------------------------------|
| Probability   50%          |  | (call) Discussed scope   21 Dec 10:30    |
| Expected      $18,000      |  |        Follow up 24 Dec  [ ]             |
| Close date    18 Dec 2026  |  | (i) Moved from Qualified to Proposal     |
+----------------------------+  |        2 Dec 09:12                       |
                                +------------------------------------------+
```

There are two columns of white panels. The left one is 360px wide and holds the details, plus the linked contacts and deals on organization and contact pages. The right one holds the timeline, the main thing on the page, with the Log activity form at its top. An organization's page has no timeline, so its contacts and deals take the right column. Each timeline entry has a round icon tinted by its type.

### Pipeline

This follows mockup 4.

```
Pipeline   Open pipeline $1,040,000   Expected revenue $321,000      [+ Add deal]

+-------------+ +-------------+ +-------------+ +-------------+ +-------------+ +-------------+
| New       8 | | Qualified 7 | | Proposal  6 | | Negotiat. 5 | | Won      24 | | Lost     10 |
| $310,000    | | $420,000    | | $190,000    | | $120,000    | | $1,284,500  | | $386,000    |
| Exp $31,000 | | Exp $105,000| | Exp $95,000 | | Exp $90,000 | |             | |             |
| [+ Add deal]| | [+ Add deal]| | [+ Add deal]| | [+ Add deal]| | [+ Add deal]| | [+ Add deal]|
| +---------+ | | +---------+ | | +---------+ | | +---------+ | | +---------+ | | +---------+ |
| |Deal name| | | |Deal name| | | |Deal Late| | | |  cards  | | | |  cards  | | | |  cards  | |
| |Org      | | | |Org      | | | |(pink)   | | | |         | | | |         | | | |         | |
| |Contact  | | | |Contact  | | | |Contact  | | | |         | | | |         | | | |         | |
| |$24,000  | | | |$85,000  | | | |$36,000  | | | |         | | | |         | | | |         | |
| | 12 Feb  | | | | 29 Jan  | | | | 18 Dec  | | | |         | | | |         | | | |         | |
| |[==   ]10%| | |[===  ]25%| | |[==== ]50%| | |         | | | |         | | | |         | |
| +---------+ | | +---------+ | | +---------+ | | +---------+ | | +---------+ | | +---------+ |
+-------------+ +-------------+ +-------------+ +-------------+ +-------------+ +-------------+
  stage tint      stage tint      stage tint      stage tint      pale grey       paler grey
```

The page header holds the title, the open pipeline and expected revenue totals (label 13/600 muted, figure JetBrains Mono 20/500), and a Sea Green **Add deal** button on the right. There are six columns sharing the width with 10px gaps, each at least 200px wide, and the board scrolls sideways if the window is narrower.

Each column is one rounded area (16px radius) tinted with its stage's `--tint-*`: Won is `--tint-won` and Lost is `--column`. The header sits inside it: the stage name in its `-text` color at 15/700 (`--ink` for Won and Lost), the count in a round `--overlay` chip, the total value in JetBrains Mono 20/500, and expected revenue for open stages. Below it, **Add deal** is a quiet `--overlay-soft` button across the column. Both overlays are half-white in light mode and half-black in dark mode.

Cards are white, 10px radius. Each shows the deal name in 14/600 (with a Late chip on the right if late), then organization and main contact in 12px muted, then the value in JetBrains Mono 15/500 with the close date on the right, and last a thin probability meter in the stage color with the percentage beside it. Won's meter is `--won` and Lost's is `--lost`. A late card is tinted `--late-tint` and its date and percentage are in `--alert-text`.

While a card is dragged it lifts with a soft shadow, and the others slide apart around a pale slot showing where it will land.

### Forms and dialogs

The form panel slides in from the right, 440px wide, over `--scrim`, a light Midnight wash in light mode and a black one in dark mode. Labels sit above the fields, errors under them, and **Save deal** / **Cancel** sit at the bottom. The form panel, the delete dialog, the small Add organization form, pickers, menus, tooltips and messages all sit on `--raised`, which is white in light mode and a lifted dark teal in dark mode, so they stand out from the black panels under them. The delete dialog is centred and 440px wide. It holds the message from the Deleting table, then **Cancel** and a `--danger` button with white text, named for the action, such as **Delete contact**.

## Visual design

The brand skill is the source for all of this.

### Color tokens

Every color lives in `frontend/src/theme/tokens.css` and nowhere else. Each token has a light value and a dark value. The light values are the colors the app had before dark mode, so light mode looks the same. Contrast figures are WCAG ratios, light first, then dark.

**Surfaces and ink**

| Token | Light | Dark | Use | Contrast |
|---|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background, row hover | |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, tables, inputs | |
| `--raised` | `#FFFFFF` | `#0E2F3A` | Form panel, dialogs, pickers, menus, tooltips, messages | Dark: Sea Mist 9.72:1, muted 5.46:1 |
| `--column` | `#E6EDEF` | `#0B2F3B` | Lost column body, hover on the pane's fold button | Midnight 10.19:1 / Sea Mist 9.73:1 |
| `--ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Headings and body text | 12.08:1 on white / 14.44:1 on black, 11.24:1 on page |
| `--ink-muted` | `#4B6E79` | `#8DA5AD` | Labels, secondary text | 5.52:1 on white, 4.98:1 on page / 8.12:1 on black, 6.32:1 on page, 5.46:1 on raised |
| `--fill-ink` | `#073B4C` | `#073B4C` | Text on Sea Green, Marigold, Coral and Lost fills, and on Won in dark mode | See the fills below |
| `--on-strong` | `#FFFFFF` | `#FFFFFF` | White text: the current section, the revenue panel's heading and figures, Cerulean fills, `--danger` | 12.08:1 on Midnight / 21:1 on black |
| `--sidebar` | `#073B4C` Midnight | `#073B4C` Midnight | Navigation rail | |
| `--sidebar-ink` | `#CDD8DB` Sea Mist | `#CDD8DB` Sea Mist | Rail text and icons | 8.3:1 |
| `--feature` | `#073B4C` Midnight | `#000000` | Revenue panel, and the best month's dot | Sea Mist 8.3:1 / 14.44:1 |
| `--feature-grid` | Sea Mist at 14% | Sea Mist at 14% | Grid lines on the revenue panel | |
| `--feature-cursor` | Sea Mist at 35% | Sea Mist at 35% | The hover line on the revenue panel | |
| `--grid` | `#E3EAEC` | `#173540` | Other chart grid lines | |

**Brand colors**

| Token | Light | Dark | Use | Contrast |
|---|---|---|---|---|
| `--primary` | `#06D6A0` Sea Green | the same | Main buttons, current section, New. `--fill-ink` text | 6.4:1 |
| `--primary-hover` | `#05C793` | the same | Main buttons on hover | |
| `--primary-text` | `#037A5C` | `#06D6A0` | Sea Green as text or icons | 5.33:1 on white, 4.71:1 on its tint / 11.13:1 on black, 8.5:1 on its tint |
| `--secondary` | `#FFC145` Marigold | the same | Qualified. `--fill-ink` text | 7.46:1 |
| `--secondary-text` | `#8A5A00` | `#FFC145` | Marigold as text | 5.93:1 on white, 5.48:1 on its tint / 12.97:1 on black, 9.52:1 on its tint |
| `--tertiary` | `#F78C6B` Coral | the same | Proposal. `--fill-ink` text | 5.13:1 |
| `--tertiary-text` | `#B4462A` | `#FF9E80` | Coral as text | 5.45:1 on white, 4.8:1 on its tint / 10.45:1 on black, 8.33:1 on its tint |
| `--info` | `#118AB2` Cerulean | the same | Negotiation, focus ring, stage-change icons | White bold 14px+ only (3.96:1). As a focus ring, 5.3:1 on black, 4.13:1 on page, 3.57:1 on raised |
| `--info-text` | `#0D6E8E` | `#4CB8DD` | Cerulean as text, links | 5.77:1 on white, 4.74:1 on its tint / 9.21:1 on black, 7.91:1 on its tint |
| `--alert` | `#EF476F` Raspberry | the same | Late, overdue | White bold 14px+ only (3.62:1) |
| `--alert-text` | `#C42850` | `#FF7A98` | Raspberry as text | 5.58:1 on white, 4.56:1 on its tint / 8.49:1 on black, 7.25:1 on its tint and on `--late-tint` |
| `--danger` | `#C42850` | the same | Every Raspberry fill with small white text: the Late chip, the connection banner, the folded pane's overdue badge and delete buttons. `--alert-text` gets lighter in dark mode, so it's never a fill | 5.58:1 |
| `--danger-hover` | `#A91F43` | the same | Delete buttons on hover | 7.08:1 |
| `--won` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Won fills and meters. Not the revenue panel, which is `--feature` | |
| `--won-ink` | `#CDD8DB` Sea Mist | `#073B4C` Midnight | Text on `--won` | 8.3:1 |
| `--lost` | `#9DB0B6` | the same | Lost. `--fill-ink` text | 5.36:1. The fill is 2.25:1 on white / 9.32:1 on black |
| `--late-tint` | `#FDECF1` | `#2B0D14` | Late cards, overdue follow-ups | Midnight 10.61:1 / Sea Mist 12.34:1 |
| `--tint-*` | Each color at 16% on white | Each color at 18% on black | Chip backgrounds and pipeline columns, with the matching `-text` color | |

The dark tints are `--tint-primary` `#01271D`, `--tint-secondary` `#2E230C`, `--tint-tertiary` `#2C1913`, `--tint-info` `#031920`, `--tint-alert` `#2B0D14`, and `--tint-won` `#252727` (Sea Mist at 18%). Sea Mist reads at 10.33:1 or more on all of them, and muted ink at 5.81:1 or more.

**Small parts**

| Token | Light | Dark | Use |
|---|---|---|---|
| `--field-border`, `--field-border-hover` | `#C9D6DA`, `#9DB0B6` | `#56767F`, `#7A949C` | Input outlines |
| `--pill-edge` | `#CDD8DB` | `#2E4A54` | Outline of the funnel's step pills |
| `--overlay`, `--overlay-soft`, `--overlay-hover` | White at 70%, 55%, 85% | Black at 45%, 35%, 60% | Count chips and **Add deal** on pipeline columns |
| `--slot`, `--slot-edge` | White at 50%, Midnight at 25% | Black at 35%, Sea Mist at 25% | Where a dragged card will land |
| `--hairline` | Midnight at 12% | Sea Mist at 16% | Card hover ring, the active segment's shadow |
| `--hover-band` | Midnight at 5% | Sea Mist at 6% | The bar chart's hover band |
| `--rail-hover`, `--rail-active` | Sea Mist at 8%, Sea Green at 16% | the same | Rail links on hover and for the current section |
| `--scrim` | Midnight at 28% | Black at 55% | Behind the form panel and dialogs |
| `--shadow-lift`, `--shadow-panel`, `--shadow-tip` | Midnight at 20%, 22%, 16% | Black at 50%, 60%, 45% | Dragged card, form panel and dialogs, tooltips |
| `--scrollbar` | Midnight at 22% | Sea Mist at 22% | Thin scrollbars on the dashboard |
| `--message-bg`, `--message-border`, `--message-text` | `#FFFFFF`, `hsl(0, 0%, 93%)`, `hsl(0, 0%, 9%)`, Sonner's own defaults | `--raised`, `--pill-edge`, `--ink` | Messages (Sonner), passed to its `--normal-bg`, `--normal-border` and `--normal-text` |

`tokens.css` also sets `color-scheme: light` or `dark`, so the browser's own controls match the mode.

### Stage, status and type colors

| Stage | Large fills (band, funnel, Won and Lost chips) | Small chips |
|---|---|---|
| New | Sea Green, Midnight text | Sea Green tint, `--primary-text` |
| Qualified | Marigold, Midnight text | Marigold tint, `--secondary-text` |
| Proposal | Coral, Midnight text | Coral tint, `--tertiary-text` |
| Negotiation | Cerulean, white bold text | Cerulean tint, `--info-text` |
| Won | `--won` with `--won-ink`: Midnight with Sea Mist text in light mode, Sea Mist with Midnight text in dark mode | The same |
| Lost | `--lost`, Midnight text | `--lost`, Midnight text |

A stage keeps its color everywhere. Other sets of three use the brand's trio:

| Set | Sea Green | Marigold | Coral |
|---|---|---|---|
| Contact status | Customer | Qualified | Lead |
| Activity type | Call | Email | Note |

Stage-change entries use Cerulean, which marks them as information.

### Type

| Use | Font | Size / line height | Weight |
|---|---|---|---|
| Page title | Instrument Sans | 28/36 | 600 |
| Panel heading | Instrument Sans | 16/24 | 600 |
| Body, table text | Instrument Sans | 14/20 | 400 |
| Labels, column headings, chips | Instrument Sans | 13/18 | 600 |
| Dashboard summary line | Instrument Serif | 30/38 | 400 |
| Headline figures | JetBrains Mono | 28/36 | 500 |
| Board and column totals | JetBrains Mono | 20/26 | 500 |
| Card value | JetBrains Mono | 15/20 | 500 |
| Rail labels | Instrument Sans | 11/14 | 500 |
| Money, counts and dates in tables | JetBrains Mono | 13/20 | 400, tabular figures |
| Probability and date on cards, chart axes | JetBrains Mono | 12/16 | 400 |

Numbers are always in JetBrains Mono, so columns of figures line up. Instrument Serif appears in two places only: the dashboard's summary line and empty states.

### Shapes

- Panels, the rail and the dashboard pane have a 16px radius, cards 10px, inputs and buttons 8px, and chips are fully round.
- Panels are `--panel` on `--page` with no outline: white on `#F0F4F5` in light mode, black on `#04232E` in dark mode. In light mode the revenue panel is the one Midnight panel. In dark mode it's black like the rest. The only shadows are on a dragged card, the form panel and dialogs, and in dark mode they're black.
- There are no gradient fills apart from the light fill under the revenue line. There are no borders on one edge of a panel, and no line across the top of the page.
- Late cards are marked by the chip and the tint, never a colored edge.
- Labels are in sentence case, not capitals.
- Focus is a 2px Cerulean ring with a 2px offset.

### Charts

- **Line chart:** on the revenue panel, a smooth 3px Sea Green line with a 20% Sea Green fill below it. Grid lines are `--feature-grid` (Sea Mist at 14%) and axis text is Sea Mist, in both modes. The current month's segment is dashed and labelled "so far", so an unfinished month doesn't look like a fall in sales. The best month has a dot in the panel's own color (`--feature`) ringed in Sea Green, and a Sea Green pill above it with its value in `--fill-ink`. Other dots appear on hover only. It uses Recharts' `monotone` curve.
- **Bar chart:** won in Sea Green and lost in `--lost`, side by side per month, with 3px rounded tops and a Won and Lost key at the top right of the panel. The axis counts whole deals. The current month is lighter and labelled "so far".
- **Pipeline band:** one 26px-tall bar split into the four open stages, sized by value with 2px gaps. Below it, a key for each stage in four columns: a color square and the stage name, the value in JetBrains Mono 16/500, and "8 deals, expected $31,000".
- **Sales funnel:** one funnel shape, top-down from New to Won. Each stage is a centred 30px bar with 8px corners in its stage color, as wide as the value that reached it (at least 84px so its name fits), with the stage name inside in its ink. Between bars, a 30px connector tapers from the bar above to the bar below, filled in the lower stage's tint (`--tint-won` for Won), so the bars read as one shape. On each connector sits a `--panel` pill with a `--pill-edge` outline, "78% reach Qualified", in JetBrains Mono 11px. The weakest step's pill has a `--tertiary-text` outline and text. To the right, in a column aligned right, each bar's value in JetBrains Mono 13/500 ink, and on each connector row the value that dropped out in muted ink, such as "−$650k", with ", weakest step" after it on the weakest one. Above the funnel, the win rate in JetBrains Mono 26/500 `--primary-text`, followed by "of the value that entered New was won". It's a small SVG component (`funnelGeometry.ts` works out the shapes), not Recharts, since `FunnelChart` can't draw the connectors and side labels this way. Hovering a bar shows its value and its share of New in the usual tooltip.
- **All charts:** one value axis per chart, pale horizontal grid lines only, axis text in `--ink-muted` JetBrains Mono 12px, and a hover tooltip as a small `--raised` panel, including on the revenue panel. Money on axes is shortened with its currency, such as `$40k` and `$1.2M`.
- **Chart colors are tokens.** Recharts props and the funnel's SVG take `var(--token)`, never a hex value, so every chart follows the mode the moment it changes. In dark mode the bar chart, funnel and band sit on black panels with the same fills. The Won bar in the funnel is Sea Mist with Midnight text.

### Motion

Quick and quiet:

- The revenue line draws in once on load, over 600ms.
- During a drag, cards slide apart over 150ms, and a dropped card settles over 150ms.
- The form panel slides in over 200ms. Dialogs and messages fade in over 150ms.
- The dashboard's right pane folds and opens over 200ms, and the charts resize with it.
- Switching between light and dark mode is instant, with no fade.
- Nothing else moves. Under reduced motion, all of it is instant.

### Words

Plain business English, short labels, sentence case and no exclamation marks.

| Where | Text |
|---|---|
| Buttons | Add deal, Save deal, Delete deal, Log activity, Mark done, Hide follow-ups, Show follow-ups, Dark mode |
| Messages | Deal saved. Deal deleted. Marked as Won. Close date set to today, probability 100%. |
| Field errors | Enter a name. Choose an organization. Enter a value of $0 or more. |
| Failed save | Couldn't save the deal. Try again. |
| Failed move | Couldn't move Website redesign, so it's back where it was. |
| Empty table | No deals yet. Add the first one. |
| Empty search | No deals match "acme". |
| Empty funnel | Deals will show here once you've added some. |
| Empty follow-ups | No follow-ups due. |
| Empty timeline | Nothing logged yet. |
| Connection lost | Can't reach Accountable. Check that it's still running. |
| Failed read | Couldn't load this. Try again. |
| Unexpected backend error | Something went wrong. Try again. |
| Stage change | Moved from Proposal to Negotiation |

Money always carries its currency: `$48,000`, and `$48,000.50` only when there are cents. Form labels say "Value (USD)". Dates read `22 Dec 2026`, times `14:05`, and dates within the current year drop the year on cards and follow-ups: `24 Dec`.

## Design reference

The look follows **mockup 4, Workbench plus** (`docs/mockups/4-workbench-plus.html`), with screenshots `4-workbench-plus-dashboard.png`, `4-workbench-plus-dashboard-collapsed.png` and `4-workbench-plus-pipeline.png`. Add `#pipeline` to the address for the board, and `?pane=closed` to open the dashboard with the pane folded. Mockups 1 to 3 in the same folder were earlier options and aren't followed.

Dark mode has no mockup. It follows the brand skill's dark surfaces and [Color tokens](#color-tokens), and its reference is the screenshots in `docs/changes/dark-mode/`: the dashboard and the pipeline in dark mode, and in light mode from before and after the change, which match apart from the toggle.

The figures in the mockups are examples, and the app's sample data follows M1 to M5. In the mockups the charts are SVGs that scale with the panel, so their text grows when the pane is folded. In the app, chart text stays at the sizes in [Type](#type) and only the plot widens.

## Commands and first run

| Command | What it does |
|---|---|
| `npm run dev` | Sets up if needed, starts the app and prints its address |
| `npm test` | Sets up if needed, runs the type checks and every test, with at least 80% unit test coverage, and fails if any fail |
| `npm run check` | Formatting, lint and complexity (Prettier, ESLint, ruff), a gitleaks secrets scan, then everything `npm test` runs. Fails if any step fails |
| `npm run check:quick` | The same, without the end-to-end tests |
| `npm run format` | Fixes the formatting (Prettier and ruff format) |
| `npm run seed` | Resets to the sample data, after asking |

`npm run dev` can't depend on any npm package, because on the first run none are installed. So `scripts/dev.mjs` uses only what comes with Node:

1. Check that Node is 24 or later and that uv is installed. If not, say which is missing and how to get it, then stop.
2. Run `npm install` if `node_modules` is missing or older than `package-lock.json`.
3. Run `uv sync --frozen`, which is instant with nothing to do. uv fetches Python 3.12 if needed.
4. Start the backend and Vite with concurrently, using `uv run --no-sync`, so nothing reaches for the network after the first run.
5. When both answer, print `Accountable is running at http://localhost:5173` and "Keep this window open while you use it. Press Ctrl+C to stop it."
6. Ctrl+C stops both servers on every platform.

If a port is taken, it stops and says "Port 5173 is in use. Is Accountable already running?"

`npm run seed` runs the same setup first, so it works before the first `npm run dev`. It accepts `--yes` for tests. Without it, it asks, and with no one at the keyboard to answer, it stops without wiping anything.

`data/accountable.db` is the default database path. `ACCOUNTABLE_DB` overrides it.

`docs/STATUS.md` holds the run instructions, because `README.md` is the course's own guide. Written for someone non-technical, it covers installing Node and uv, running `npm run dev`, keeping the window open, stopping with Ctrl+C, the seed command, and copying `data/accountable.db` as a backup.

## Security

There's no sign-in, so the app relies on being reachable only from this computer:

- The backend and Vite listen on `127.0.0.1` only.
- The backend's trusted host check accepts only `localhost` and `127.0.0.1`, and it allows no cross-origin requests. This stops other websites open in the same browser from reading or changing customer data.
- The backend serves no API docs pages.
- Vite's CORS support is off, and it serves only `frontend/` and its packages, never the rest of the repo or the database.
- The API accepts only `application/json` request bodies, which a plain HTML form on another site can't send.
- Website links must be `http` or `https`, so a saved value can't run a script when clicked. Links open in a new tab with `rel="noopener noreferrer"`.
- Text is always rendered as text, never as HTML.
- The database file stays out of git.
- CI needs no secrets and only reads the repo. On every push to any branch it scans with gitleaks before installing anything, then runs `npm run check:quick`. CI doesn't run the end-to-end tests, so run `npm run check` locally for those.

## Testing

`npm test` runs the TypeScript type checks for the frontend and the end-to-end tests (Vite doesn't check types) and ty for the backend, then pytest, Vitest and Playwright, using databases of their own. pytest (statements and branches together) and Vitest (each of statements, branches, functions and lines) fail under 80% unit test coverage. Every step runs even if an earlier one fails, it prints a pass or fail summary, and it exits non-zero if any test fails. Vitest and Playwright fail on a stray `.only`.

`npm run check` runs Prettier and ESLint (TypeScript, React Hooks and jsx-a11y recommended rules, no warnings allowed) on `frontend/`, ruff format and ruff check on `backend/` and `e2e/`, a maximum cyclomatic complexity of 15 per function (ESLint's `complexity`, ruff's C901), and gitleaks over every commit and over the working copy minus what git ignores (so `.env` can hold real secrets), then everything `npm test` runs. `npm run check:quick` leaves out Playwright.

Three hooks run checks without being asked:

- **Pre-commit (lefthook).** `npm install` installs it, and `setup.mjs` does if it's missing. It formats the staged files (Prettier, ruff format) and stages the result. Then it runs ESLint and ruff check on them, tsc and ty across the project, and gitleaks on the staged changes. It leaves out the tests so a commit stays quick.
- **Claude Code Stop hook.** In `.claude/settings.json`. When a turn ends it runs `npm run check:quick`, and if that fails it blocks the stop once and sends the failures back. The next stop goes through, so it can't loop, and the owner is told if the check still fails. A turn that changed nothing since the last pass skips the check.
- **Claude Code PreToolUse hook.** It refuses any edit to `.env` or `.env.*` (but not `.env.example`), whether by the file tools or by a shell command that names the file.

ESLint needs TypeScript's JavaScript API, which TypeScript 7 doesn't have, so the `frontend` workspace keeps TypeScript 6.0 for typescript-eslint while tsc runs TypeScript 7.

**Backend (pytest)**, each test on a fresh temporary database:

- Every row of the S1 table with today's date fixed, including S2's typed values, S3's hand-set probability and a reopened deal
- Board moves: position within a column, between columns, the top and bottom, and the renumbering of both columns
- Every delete rule and its preview counts, including the 409 for an organization with won or lost deals only
- Required fields, F5's checks, F6's future close date and the activity check constraint
- An unexpected error still answers in JSON
- Dashboard figures against a small dataset with known answers, including month boundaries, the current month, the next 7 days, an edited close date and a reopened deal
- The funnel, including a skipped stage, a deal moved backwards, a lost deal, a deal created at Won, and its window in fixed time zones
- Both timelines, including a deal whose main contact changes, with no duplicates, and one contact's last activity
- Expected revenue against `shared/expected-revenue-cases.json`
- The sample data meets every line of M3, including when seeded on the 1st of a month, on 31 Dec and on 1 Mar
- First start, and an emptied database staying empty after a restart
- The security checks: a foreign host and a non-JSON body are refused

**Frontend (Vitest):** money and date formatting, including dates near midnight; the greeting; search ignoring case and accents; `useToday` rolling over at midnight; the API client telling a backend error from a lost connection; the table's search, sort and paging; the deal form's stage behavior (F7); board totals against the shared cases; card moves and putting back one failed move; the funnel's shapes; the revenue axis steps; the side pane's fold and memory; and the mode: light by default, the Dark mode button's name, icon and `aria-pressed`, the choice stored and read back from the `data-theme` attribute, a failed write still switching, every color living in `tokens.css`, and the token contrast pairs in both modes. Odd or unreadable `localStorage` is handled by the inline script in `index.html`, so `e2e/theme.spec.ts` proves that part.

**End to end (Playwright Test)**, with the installed Chrome:

- Each worker starts its own backend and Vite, on ports from 8800 and 5200, with its own temporary database, and `reuseExistingServer` is off. Reusing a server could attach to a running copy of the app and change real data.
- Every test fails on any console error or warning, and on any request to an address outside the computer. The second check proves C2.
- The contrast check in `e2e/quality.spec.ts` covers everything it already checks, once in each mode.
- Drags use `page.mouse` with several small moves, because dnd-kit needs to see the pointer travel. One test drags with the keyboard.
- Tests reach the app at `127.0.0.1`, so a slow lookup of `localhost` on Windows can't stall them.
- A stress run fills a database to the Q1 sizes and checks the timings. It runs last and alone. A smooth drag means 95% of frames under 50ms and none over 300ms. With `CI` set, the drag test only fails on a freeze, a frame over 500ms, because GitHub's runners draw without a graphics card at about half a real computer's speed. The owner chose this on 24 Dec 2026 after a CI run measured 83ms and 250ms against 22ms and 150ms locally. CI no longer runs the end-to-end tests, so this applies only when they run with `CI` set.

| Area | Requirements | End-to-end file |
|---|---|---|
| Start and land on the dashboard with sample data | C1, C2, N1, N2, M1 to M5 | `e2e/start.spec.ts` |
| Add, search, sort, edit, delete; kept after a refresh and a restart; reset | T1 to T9, F1 to F11, D1 to D4, C3 to C5 | `e2e/records.spec.ts`, `e2e/data.spec.ts` |
| Status filter and linked records on each page | T6, R1 to R5 | `e2e/records.spec.ts` |
| Pipeline drag, probability, position, totals, add in a column, late | P1 to P10, S1 to S5 | `e2e/pipeline.spec.ts` |
| Timelines, stage-change entries, follow-ups until done | A1 to A6, S4, H7 | `e2e/activities.spec.ts` |
| Dashboard figures match the data and update | H1 to H10 | `e2e/dashboard.spec.ts` |
| Errors, edge cases and working offline | N4 to N6, F10, F11, D1, P4, C2 | `e2e/failures.spec.ts` |
| Keyboard, contrast, layout, in both modes | N3, Q3, P9 | `e2e/quality.spec.ts` |
| Dark mode: the button on every section, charts, the form panel, dialogs and messages following it, remembered after a reload, no light flash on a dark reload | N7, N8 | `e2e/theme.spec.ts` |
| Speed at the Q1 sizes | Q1 | `e2e/stress.spec.ts` |
| Data stays on this computer | Security | `e2e/security.spec.ts`, `backend/tests/test_security.py` |
| Sharp, on brand, stunning dashboard | Visual design, Design reference | Checked by eye against mockup 4 |

**By hand:** passing tests is necessary, but it isn't enough. Before a change is called done, someone uses what it touches end to end in a real browser at 1440×900 and 1280×720, in light mode and dark mode, the way a salesperson would, with the console open and no errors in it, and compares each screen with mockup 4. A change to running or keeping data includes a restart, a reset and starting with the network off. The project owner has the final say.
