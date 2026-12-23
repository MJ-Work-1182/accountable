The MVP is in the Design stage, on the `mvp` branch. No code yet.

- Done: `docs/intent.md` agreed. An interview settled the rules for deleting records, which links are required, Won and Lost on the pipeline, which timelines show an activity, the probability of close for each stage, the close date when a deal is won or lost, and the dashboard's 12-month range.
- Done: `docs/spec.md` agreed, with requirements, technical design and visual design. All 8 concerns at its top were settled by accepting their recommendations.
- Done: `docs/spec.md` rewritten in full detail. Concerns are split into Decided, Worth knowing and Calls made. Part 1 has numbered requirements (shell, tables, forms, deleting, stage changes, activities, record pages, pipeline, dashboard, sample data, running, quality). Part 2 covers architecture, the finished repo layout, libraries with versions, data model, backend rules, API, frontend, screens with wireframes, visual design, motion, words, commands, security and testing.
- Done: `docs/TECH_STACK.md` lists the libraries and technical choices from the spec.
- Done: three mockups of the dashboard and pipeline in `docs/mockups/`: `1-ledger`, `2-spotlight` and `3-workbench`. Each is one HTML file with a dashboard and a pipeline view (add `#pipeline` to the address), plus a screenshot of each view. All three use the same example figures from `shared.js`.
- Done: mockup 4, `4-workbench-plus`, made from the owner's feedback: mockup 3's look and pipeline, mockup 2's revenue and won-and-lost charts, an improved funnel (joined shape, value dropped per step, weakest step, win rate), and a follow-ups pane that folds to a strip (`?pane=closed`). Screenshots of the dashboard open and folded, and of the pipeline.
- Done: `docs/spec.md` records mockup 4 under "Chosen design", with the reasons. H1, H6 and H7 are updated, H7a is new, and the shell, dashboard, pipeline, type, tokens, charts and motion sections now match mockup 4.
- Done: the owner confirmed mockup 4 as the chosen design on 23 Dec 2026.
- Done: `docs/plan.md` written, with the files that change, nine phases of work, the risks and the tests that prove it.
- Done: `docs/plan.md` gained Foundation rules (SQLite only in `db.py`, code grouped by area, no layers or generic CRUD, `today` passed in, nothing for undesigned features), two matching risks and a check at the end of each phase. `docs/spec.md` now splits `schemas/` by area.
- Next: the owner questions the plan, then a fresh session builds the MVP from it.
