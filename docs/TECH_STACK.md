This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API under `/api`. In development Vite proxies `/api` to the backend on port 8000, so the browser only uses port 5173. The backend keeps the data in a local SQLite database file, `data/accountable.db` (ignored by git), using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new. Foreign keys are switched on for every connection. The `ACCOUNTABLE_DB` environment variable can point the backend at a different file. Money is stored as whole cents.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well. The chosen ones are:

| Job | Library |
|---|---|
| Routing | React Router |
| Server data, caching and optimistic updates | TanStack Query |
| Data tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Dialogs, menus, popovers | Radix UI primitives (`radix-ui`). Stage and status use the browser's own dropdown |
| Searchable pickers | `cmdk` inside a Radix Popover |
| Forms and validation | React Hook Form with Zod and `@hookform/resolvers` |
| Dates | date-fns |
| Messages | Sonner |
| Icons | lucide-react |
| Styling | CSS Modules, with the brand as CSS custom properties |
| Fonts | `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`, bundled so the app works offline (no Google Fonts requests) |
| API models | Pydantic v2, with FastAPI and Uvicorn |
| Running frontend and backend together | `concurrently` |

`docs/spec.md` lists the version of each, checked on 22 Dec 2026.

For now it runs locally. GitHub Actions (`.github/workflows/ci.yml`) runs `npm run check:quick` on every push, so every check except the end-to-end tests. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails or unit test coverage is under 80%
- `npm run check` runs every quality check and then `npm test`; `npm run check:quick` skips the end-to-end tests; `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest with Testing Library
2. Unit tests for the backend, using pytest with FastAPI's TestClient
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, set with `ACCOUNTABLE_DB`, so running them never changes your data.
