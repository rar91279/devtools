## Why

Round 80 items 5 and 6 (user, 2026-12-21: "Docs overhaul (incl new 5 minute introduction)"; the round plan: README points to it). A new user today lands on a 3,531-line guide or on the Antora index, which starts with the install and a list of thirteen tabs. Nothing walks them through the one loop that shows what the extension is for: pick a component, change a value, see why it updated, record what happened.

`README.md` repeats the tab list in an order the panel no longer has (Components first, no Overview, Resources, i18n or Validation) and says "Release candidate: 2.0.0-rc.1" while `package.json` is `2.0.0-rc.2`.

## What Changes

- New Antora page `quick-start.adoc`, "5-minute introduction", first in the nav, and the same section first in `docs/user-guide.md` (after Contents). Six short steps, each one action and what you see: install (link to Install and open), open the Aurelia panel, pick a component (picker, Alt+P), edit a value in the inspector, see why it updated (Track updates, the inspector's Updates section), record the Timeline and click. It ends with three "Next" links (Components, Timeline, Profiler). Existing screenshots only; QA adds new ones if a step has none.
- `README.md`: a "Start here" line near the top links the 5-minute introduction (the Antora page and the guide section); the tab list becomes one line in panel order, linking to the guide instead of describing each tab; the release line reads the version in `package.json`.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `user-docs`: the 5-minute introduction and the README link.

## Impact

`docs/antora/modules/ROOT/pages/quick-start.adoc` (new), `nav.adoc`, `docs/user-guide.md`, `README.md`; `tests/docs-structure.spec.ts` (from `docs-overhaul`) gets the quick-start checks. No product code, 0 hook bytes. UX noise check: at most one screen of text per step, no feature lists; the README gets shorter, not longer.
