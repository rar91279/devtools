## Why

Three small open rows the Project Owner picks for round 52 (roadmap "Next: round 52", order 6, last). Feature ids: `panel-router-tab`, `services-tab`, `component-inspector`; no dependency.

- Fifth audit "Left out": the Router tab's `starts` map (`router-tab.ts:201`, `:763`) gets one entry per navigation and is cleared only when the page navigates; a long single-page session grows it without bound. Memory comes before idiomatic code, and the fix is one line.
- UX 13: the Services container tree takes 35 % of the left column (`split-pane default-ratio="0.35"`, `services-tab.html:35`) for 3-4 rows, so the services list shows about six rows with its own scrollbar.
- UX 7 (part): Evaluate needs `this.`; `value * 2` answers "value is not defined" with no hint, and the expression history is kept across apps (v2 expressions offered on the v1 page).

## What Changes

- The Router tab deletes a navigation's start time when its end or error arrives.
- Until the user moves the divider, the Services container tree is as tall as its rows (capped at the current stacked share, 40 %); a moved divider keeps its stored ratio as today.
- An Evaluate "X is not defined" error for a name the selected component has as a property adds "Did you mean this.X?"; the expression history is cleared when the inspected origin changes.

Left out: evaluating without `this.` (a scope fallback changes what an expression means; the hint covers the common case), the 1-3 px pane height gap and page buffers after DevTools closes (both bounded, no user report), the i18n plugin rows of UX 18 (plugin adapter content, low value).

## Capabilities

### Modified Capabilities
- `panel-router-tab`: bounded navigation start map.
- `services-tab`: container tree fits its rows.
- `component-inspector`: Evaluate hint and per-origin history.

## Impact

`src/panel/tabs/router-tab.ts`, `src/panel/tabs/services-tab.html|ts`, `src/sidebar/components/split-pane.*` (one optional bindable), `src/sidebar/components/inspector-view.ts`. No `types.ts` change, no hook change. v1: same as v2.
