## Why

The round 33 QA passed with one open defect: the Store tab announces "N actions" every time the panel is shown, also while another tab is selected, so the shared live region can lose another message (the QA saw it replace "Track updates off"). Round 33 `round-32-leftovers` also recorded a rough edge: under load a click on a closed value in the inspector can do nothing, because a refresh replaced the row's debug value and the panel drops the empty answer without a word.

Roadmap feature id: `round-33-leftovers` (roadmap "Next: round 34", item 0). Dependencies: none; it goes first.

## What Changes

- (a) The Store tab announces a load only while it is the selected tab. Showing the panel with another tab selected refreshes the Store tab silently.
- (b) A click on a closed value whose debug value a refresh replaced asks once more with the debug id of the row now at the same path. If that also answers nothing, the live region says "Couldn't open <name>: it changed while loading. Click again."
- (c) Watch only: navigation-recovery "Select parent in the Elements pane", the `broken-widget` and Aurelia 1 missing-row watches and the leak specs stay in the round 34 full suite.
- (d) Closed without work: no round 33 number was worse than run noise; the round 33 archive is done (`1d6bf8ed` to `10409a92`).

Aurelia 1: both fixes are panel-side and shared; the Store e2e and the inspector expand e2e run on the v1 fixture once.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: MODIFIED "Loading state" (its announcement sentence moves out) and ADDED "Load announcement on the selected tab".
- `component-live-state`: ADDED "Expand click after a refresh".

## Impact

`src/panel/tabs/store-tab.ts` (`setVisible`, `refresh`), `src/panel/panel-app.ts` (`syncTabActivity`), `src/sidebar/components/property-list.ts` (`toggleExpand`), `tests/store-tab*.spec.ts`, `tests/property-list.spec.ts`, `e2e/tests/store-devtools.spec.ts` or `update-highlighting-devtools.spec.ts`. No hook code, recording path, permission, dependency, UI control or pre-hook byte.
