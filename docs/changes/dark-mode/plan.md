# Plan: dark mode

This builds what `intent.md` asks for, as `docs/spec.md` now describes it: N7, N8, the light and dark [Color tokens](../../spec.md#color-tokens), and the Dark mode button on the rail. No new packages.

## Files that change

### Frontend, `frontend/`

| File | Change |
|---|---|
| `index.html` | Links `src/theme/tokens.css` and `src/theme/base.css` in the head, so the page color is there before any JavaScript runs. A short inline script reads `accountable.theme` and sets `data-theme="dark"` on `<html>` when it says `dark`. Anything else, or a storage error, leaves it light. |
| `src/main.tsx` | Stops importing `tokens.css` and `base.css`, which `index.html` now links. `fonts.css` stays. |
| `src/theme/tokens.css` | Every token in the spec, with light values on `:root` and dark values on `:root[data-theme="dark"]`, and `color-scheme` set to match. New tokens: `--raised`, `--fill-ink`, `--on-strong`, `--feature`, `--feature-grid`, `--primary-hover`, `--danger`, `--danger-hover`, `--field-border`, `--field-border-hover`, `--pill-edge`, `--overlay`, `--overlay-soft`, `--overlay-hover`, `--slot`, `--slot-edge`, `--hairline`, `--hover-band`, `--rail-hover`, `--rail-active`, `--shadow-tip`, `--scrollbar` and `--message-bg`, `--message-border`, `--message-text`. Each light value is the hard-coded color it replaces, copied exactly. |
| `src/theme/useTheme.ts` | New. Holds the mode. It starts from the `data-theme` attribute the inline script set, and on a toggle sets the attribute and writes `localStorage`. A failed write is reported to the console as a warning and doesn't stop the switch. |
| `src/components/ThemeToggle.tsx` | New. The Dark mode button: `moon` or `sun`, name "Dark mode", `aria-pressed`, `title`. |
| `src/components/Shell.tsx` | Puts `ThemeToggle` above the date. Passes the `--message-*` tokens to Sonner's `--normal-bg`, `--normal-border` and `--normal-text` through the Toaster's `style` prop, because an inline style beats the stylesheet Sonner injects at runtime. |
| `src/components/Shell.module.css` | Styles for the toggle. The rail hover and active colors become `--rail-hover` and `--rail-active`, and the white label becomes `--on-strong`. |
| `src/components/ui.module.css` | Primary hover becomes `--primary-hover`. The delete button becomes `--danger` and `--danger-hover` with `--on-strong`. Input borders become `--field-border` and `--field-border-hover`. The active segment's shadow becomes `--hairline`. |
| `src/components/Chip.module.css` | The white-on-Raspberry chip becomes `--danger` with `--on-strong`. |
| `src/components/States.module.css` | The connection banner becomes `--danger` with `--on-strong`. |
| `src/components/ConfirmDelete.module.css`, `FormPanel.module.css`, `RecordPicker.module.css` | Background becomes `--raised`. The scrim and shadow use their tokens. |
| `src/dashboard/Dashboard.module.css` | The revenue panel becomes `--feature`, not `--won`, and its white text becomes `--on-strong`. The tooltip becomes `--raised` with `--shadow-tip`. The overdue badge becomes `--danger`. The scrollbars become `--scrollbar`. |
| `src/dashboard/RevenueChart.tsx` | `SEA`, `MIDNIGHT` and `MIST` and the two `rgba` strings give way to `var(--primary)`, `var(--feature)`, `var(--sidebar-ink)`, `var(--feature-grid)` and `var(--fill-ink)`. |
| `src/dashboard/WonLostChart.tsx` | Colors become `var(--primary)`, `var(--lost)`, `var(--ink-muted)`, `var(--grid)` and `var(--hover-band)`. |
| `src/dashboard/SalesFunnel.tsx` | The `FILL` table becomes stage tokens (`--primary`, `--tint-primary`, `--fill-ink`, `--won`, `--won-ink`, `--tint-won` and so on). The pills become `--panel`, `--pill-edge` and `--tertiary-text`, and the value text becomes `--ink`. |
| `src/pipeline/Pipeline.module.css` | The half-white overlays, the slot, the hover ring and the drag shadow use their tokens. |
| `src/theme/useTheme.test.ts`, `src/components/ThemeToggle.test.tsx`, `src/theme/tokens.test.ts` | New unit tests (see [Proof](#proof)). |
| `src/components/Shell.test.tsx` | Adds the toggle's place on the rail. |

### End to end, `e2e/`

| File | Change |
|---|---|
| `e2e/theme.spec.ts` | New (see [Proof](#proof)). |
| `e2e/quality.spec.ts` | The contrast test runs once in each mode. The 1280×720 layout test also runs in dark mode. |

### Docs

| File | Change |
|---|---|
| `docs/changes/dark-mode/take-screenshots.mjs` | New. Starts its own backend and Vite on a temporary database with `scripts/servers.mjs`, as the end-to-end tests do, so it never touches `data/accountable.db`. Then it saves the dashboard and the pipeline at 1440×900 in the mode given (`light` or `dark`) under a given name. Run with `node`. |
| `docs/changes/dark-mode/*.png` | `light-before-dashboard.png`, `light-before-pipeline.png`, `light-after-dashboard.png`, `light-after-pipeline.png`, `dark-dashboard.png` and `dark-pipeline.png`. |
| `docs/spec.md` | Five corrections found while planning, listed under Phase 1. |
| `docs/STATUS.md` | Dark mode marked done once the Proof passes. |

The backend doesn't change.

## Order of work

Each phase ends with `npm run check:quick` passing. The last phase ends with `npm run check`.

### Phase 0: the "before" screenshots

1. Write `take-screenshots.mjs`. It parks the mouse off the page, waits for the charts to finish drawing and turns animations off, so two runs on the same day give the same picture.
2. With the code untouched, run it in light mode and save `light-before-dashboard.png` and `light-before-pipeline.png`.
3. Commit the script and the two images on their own, so "before" is fixed in history.

### Phase 1: spec corrections

Update `docs/spec.md` for what the code showed:

1. `--danger` covers every Raspberry fill with small white text, not only delete buttons: the Late chip, the connection banner, the folded pane's overdue badge and delete buttons. Today they all use `--alert-text` as a fill, which gets lighter in dark mode.
2. The revenue panel draws with `--won` today. It moves to `--feature`.
3. Add the `--message-bg`, `--message-border` and `--message-text` tokens. Their light values are Sonner's own defaults (`#FFFFFF`, `hsl(0, 0%, 93%)` and `hsl(0, 0%, 9%)`), so messages look as they do today. The dark values are `--raised`, `--pill-edge` and `--ink`.
4. `tokens.css` and `base.css` are linked from `index.html`, not imported by `main.tsx`, so a dark reload doesn't flash white before the JavaScript loads.
5. Vitest's mode tests read the mode back from the `data-theme` attribute. Odd or unreadable `localStorage` is handled by the inline script, so `e2e/theme.spec.ts` proves that part.

### Phase 2: tokens, with light mode unchanged

1. Add every new token to `tokens.css` with its light value only.
2. Replace each hard-coded color in the files listed above with its token, one file at a time. Recharts and the funnel take `var(--token)` strings.
3. Write `tokens.test.ts`, which fails on any color literal outside `tokens.css`.
4. Move the two stylesheets into `index.html`.
5. Take `light-after-*.png` with the script and compare them with the "before" pair by eye. Nothing should differ yet, not even the toggle, because it isn't there yet. Fix any difference before going on.

### Phase 3: the dark values

1. Add the `:root[data-theme="dark"]` block, with the values from the spec, and `color-scheme`.
2. Add the token contrast checks to `tokens.test.ts`.
3. Flip the attribute by hand in DevTools and walk every screen in dark mode: the dashboard with the pane open and folded, the pipeline with a late card and a drag in progress, all three tables, the three record pages, the forms, the Add organization form, a picker, the delete dialog, a tooltip, a message and the connection banner.

### Phase 4: the toggle and its memory

1. Write `useTheme.ts` and `ThemeToggle.tsx` with their tests.
2. Add the toggle to the rail, and the inline script to `index.html`.
3. Hook Sonner to the `--message-*` tokens.
4. Write `e2e/theme.spec.ts`, and extend `quality.spec.ts` to both modes.

### Phase 5: screenshots, the check by hand, and finishing

1. Take `light-after-*.png` again, now with the toggle, and `dark-*.png`. The light pair must match "before" apart from the toggle (success criterion 4).
2. Do the check by hand at 1440×900 and 1280×720 in both modes, with the console open.
3. `npm run check` passes.
4. Update `docs/STATUS.md`. Then follow `docs/IMPROVE.md` at Deploy.

## Risks

| Risk | What could go wrong | What we do about it |
|---|---|---|
| Light mode drifts | Moving about 50 hard-coded colors into tokens changes a shade somewhere, against the constraint that light mode looks exactly the same. | Each light value is copied from the literal it replaces. Phase 2 ends with a before and after comparison before any dark value exists. The light values of the old tokens don't change. |
| Tokens that mean two things | The revenue panel uses `--won`, and four white-text fills use `--alert-text`. Both get new dark values, which would turn the revenue panel Sea Mist and fail contrast on the Late chip, the banner, the badge and the delete button. | These move to `--feature` and `--danger` in Phase 2, while the dark values don't exist yet, so the change is invisible. `tokens.test.ts` checks white on `--danger` in both modes. |
| A flash of the wrong color | The stylesheets are imported by JavaScript today, so the page is white for a moment on every load. In dark mode that's a white flash. | The stylesheets move to `<link>` tags in `index.html`, and the inline script sets the attribute before them. `theme.spec.ts` holds back `main.tsx` and checks the page is already dark. |
| `var()` in SVG attributes | The charts pass colors as SVG attributes. If Chrome didn't resolve `var()` there, the charts would draw black. | Chrome should resolve `var()` in SVG presentation attributes, but this hasn't been tried in this app. Phase 2 converts one chart first and checks it in the browser. If a prop doesn't take it, it goes through `style` instead, still as a token. |
| Sonner keeps its own colors | Sonner injects its stylesheet when the page runs and sets its own light colors, which win over ours. | The tokens go in through the Toaster's `style` prop, which beats any stylesheet. `theme.spec.ts` checks a message's background in dark mode. |
| Contrast that the browser check skips | The contrast check in `quality.spec.ts` skips SVG text and messages, so chart labels and toasts aren't covered. | `tokens.test.ts` checks every text and fill pair from the spec's token table, read straight from `tokens.css`, in both modes, so charts and messages are covered by their tokens. |
| Screenshots that differ for the wrong reason | The greeting, the rail's date and the sample dates depend on the day and time, and the revenue line draws in, so two shots can differ when nothing changed. | Before and after are taken on the same day by the same script, from a fresh seed, with animations off and the mouse parked. If the day changes between them, both are taken again on the same commit range. |
| The rail at 1280×720 | One more button at the foot of the rail could push the date off the bottom or make the rail scroll. | The 1280×720 layout test in `quality.spec.ts` already runs at that height, now in both modes too. |
| Storage that can't be used | `localStorage` can throw (disabled storage, quota). An error there would break the page or the toggle. | The inline script falls back to light when it can't read. `useTheme` warns when it can't write and still switches. Both cases are tested. |
| The two places that read the mode | The inline script and `useTheme` could disagree. | Only the inline script reads `localStorage`. `useTheme` starts from the attribute it set, so there is one reader and one source of truth. |

## Proof

### Frontend unit tests (Vitest)

**`src/theme/useTheme.test.ts`**

- Starts light when `<html>` has no `data-theme`.
- Starts dark when `data-theme` is `dark`.
- Toggling sets `data-theme` and stores `dark`. Toggling back sets `light` and stores `light`.
- When `localStorage.setItem` throws, the mode still switches and a warning is logged.

**`src/components/ThemeToggle.test.tsx`**

- The button is named "Dark mode" in both modes, with `aria-pressed` `false` in light mode and `true` in dark mode.
- It shows the moon in light mode and the sun in dark mode.
- Pressing it with a click, Enter or Space switches the mode.

**`src/theme/tokens.test.ts`**, reading the source files with Node's `fs`:

- No color literal (`#hex`, `rgb()`, `rgba()`, `hsl()` or a color keyword such as `white`) appears in any `.css`, `.ts` or `.tsx` file under `src/` except `tokens.css` and tests.
- Every token in the dark block also exists in the light block.
- Every text and fill pair from the spec's token table meets 4.5:1 in both modes, computed from the values in `tokens.css`. Large white bold on Cerulean and on Raspberry uses 3:1, as decision 2 says. That covers ink and muted ink on the page, panels, raised surfaces, columns and every tint. It also covers each `-text` token on black and on its tint, `--fill-ink` on every bright fill, `--won-ink` on `--won`, white on `--danger` and `--danger-hover`, and `--alert-text` on `--late-tint`.

**`src/components/Shell.test.tsx`**

- The rail has the Dark mode button between the sections and the date.

The 80% coverage minimum still applies.

### End-to-end tests (Playwright)

**`e2e/theme.spec.ts`**

- A fresh visit opens in light mode, with no `data-theme="dark"` and a page background of `#F0F4F5`.
- The Dark mode button is on every section (`/`, `/pipeline`, `/deals`, `/contacts`, `/organizations`) and on a record page.
- Pressing it turns the page `#04232E` and the panels black straight away, with no reload. The revenue panel turns black and the rail stays Midnight.
- After a reload, dark mode is still on, and it's still on after going to another section. Pressing the button again and reloading brings back light mode (success criterion 2).
- A dark reload paints dark first. With `main.tsx` held back by `page.route`, `<html>` already has `data-theme="dark"` and the body is already `#04232E`.
- In dark mode, the deal form, the delete dialog, a picker's list and a message (from saving a record) are on `--raised`, not white.
- With `accountable.theme` set to something odd, such as `purple`, the app opens light and the button still works.
- No console errors or warnings, as in every test.

**`e2e/quality.spec.ts`**

- "Text meets AA contrast on every screen" runs in light mode and again in dark mode, on every section, the contact page and the contact form.
- The 1280×720 layout test also runs in dark mode, so the rail with the new button fits.
- The keyboard test reaches the Dark mode button with a visible focus ring.

The rest of the suite, the stress run included, runs unchanged in light mode. Passing it shows that nothing else changed.

### Screenshots and the check by hand

- The `light-before-*` and `light-after-*` pairs match apart from the toggle (success criterion 4), and the `dark-*` shots are saved (success criterion 3).
- Someone walks every screen in both modes at 1440×900 and 1280×720 with the console open, following the Phase 3 list, and compares light mode with mockup 4.
- `npm run check` passes (success criterion 1).
