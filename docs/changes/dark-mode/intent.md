# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **The toggle sits at the foot of the rail, above the date.** It's a moon icon button in light mode and a sun in dark mode. Its accessible name is always "Dark mode", with `aria-pressed` set to `true` in dark mode. Page headers don't change.
- **Dark surfaces follow the brand skill.** The page is `#04232E`, panels and cards are black, and ink is Sea Mist. Accent colors are lightened where they're used as text.
- **The rail stays Midnight, and the revenue panel goes black** like every other panel. It keeps its Sea Green line.
- **Light mode is proven unchanged with before and after screenshots.** Light-mode shots of the dashboard and the pipeline, taken before and after the change, are saved in docs/changes/dark-mode/ and compared by eye. There's no automated pixel test.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
4. The light-mode screenshots from before and after the change match, apart from the toggle.
