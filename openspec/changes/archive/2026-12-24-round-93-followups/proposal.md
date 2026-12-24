## Why
Round 93 QA left defects D3 to D6 and small review findings, and the round 94 captures and expert reviews found four more. Feature: carry-over, round 94 item 0. Depends on: nothing. D3 (two boxes with one visible name) and the getter values in the graph are built in `reactivity-graph-answers`, the search row points in `search-row-one-behaviour`.

## What Changes
- The command palette works on every opening, not only the first.
- Services marks matches in the same pink as every other list.
- The selection comes back after a reload on a slow page (D5).
- Aurelia 1: a getter that only other getters read gets its Reactivity row (D4).
- The watch keeper waits longer after each miss.
- Small: `moveTo()` counts as moved; the misplaced comment at `shortcutsOff`; the attribute badge at 280 px where the row has no brackets; router messages are not sanitized for nothing; three points in the unregistered elements; one divider line between i18n columns; two sentences in the docs; layout time of very long chains.

Aurelia 1: D4 and the attribute badge are Aurelia 1 only; the rest is the same on both.

## Capabilities
### Modified Capabilities
- `devtools-panel`, `component-tree-ui`, `reactivity-inspection`, `property-watch-and-break`.

## Impact
`command-palette.ts`, `tree-view.css`, `components-tab.ts`, `devtools-shell.ts`, `watch-keeper.ts`, `reactivity-graph/*`, `src/hook/reactivity.ts`, `timeline.ts`, `v1-timeline.ts`, `unknown-elements.ts`. At most 200 hook bytes net.
