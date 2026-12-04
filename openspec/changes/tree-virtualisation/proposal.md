## Why

`<tree-view>` renders one DOM row for every node of the tree, including rows the filter hides (`hidden` attribute). A page with 1,000 components gives 2,000 to 3,000 rows once template controllers and synthetic views are counted, and every snapshot, filter keystroke and toggle re-renders all of them. Round 3 shipped the "Components tree" hide settings, which shrink the tree only when the user turns them on. The user picked tree virtualisation as the first item of round 6.

Roadmap feature id: `tree-virtualisation` (roadmap "Next: round 6", item 1; deferred-analysis "Tree virtualisation (>500 rows)"; backlog next-round #30).
Dependencies: `component-tree-ui` (tree-view, roving tabindex, in-place filter, Find component stepping), round 3 "Tree settings hide rows" (`withoutRows` in `components-tab.ts`, applied before the tree sees the items). No hook change.

## What Changes

- `<tree-view>` renders only the rows inside the scroll viewport plus an overscan of 20 rows above and below, with two `aria-hidden` spacer elements that keep the scroll height, once the tree has more than 300 visible rows. At 300 rows or fewer it renders exactly as today.
- Rows hidden by the filter are never rendered in virtual mode. Rows hidden by the tree settings never reach the tree (unchanged).
- A public `scrollToRow(id)` on `<tree-view>` replaces the `rowElement(id)?.scrollIntoView(...)` calls in the Components and Router tabs, so selecting, revealing, Find component stepping, picker hover and keyboard moves reach rows that are not rendered yet.
- The roving tab stop survives virtualisation: when the tabbable row is outside the window, the tree body takes the tab stop and hands focus to that row after scrolling it into view.
- The v2 fixture gets a `?many=<n>` query flag that adds `<many-items>` with `n` small components (each with an `if` child), used by the e2e and the performance check.
- Aurelia 1: works the same, the change is UI only.

No new UI copy. Out of scope: virtualising the Timeline, Store log, Messaging log or property lists; rows of variable height; pulling children lazily from the hook; speeding up the hook's tree snapshot.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED requirements for windowed rendering, the 300-row threshold, scrolling to off-screen rows and the tab stop in virtual mode.

## Impact

- UI: `src/sidebar/components/tree-view.ts|html` (window, spacers, `scrollToRow`, scroll container lookup, cached flat rows), `src/sidebar/sidebar-app.css` (spacer rule), `src/panel/tabs/components-tab.ts` and `src/panel/tabs/router-tab.ts` (call `scrollToRow`).
- Fixture: `e2e/fixtures/aurelia-app/src/components/many-items.ts|html`, registered in `main.ts`, rendered from `app.html` only with `?many`.
- Tests: `tests/tree-view.spec.ts` additions, new `e2e/tests/tree-virtualisation.spec.ts`.
- No hook, contract, permission or dependency change.
