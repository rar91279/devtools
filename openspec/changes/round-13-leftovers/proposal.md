## Why

The round 13 QA pass found four open defects: a component link clicked within about 300 ms after a navigation selects nothing (the Components tab checks the id against the tree from before the navigation and the caller ignores the `false`); `parseProfileFile` checks only the top-level shape, so a hand-edited file with a broken activity can break the Profiler render; the profiler e2e "ranks the counter" is flaky because `app` sometimes ranks first; and every Settings visit with the JetBrains preset sends 11 `/api/about` requests, which Chrome logs as refused connections in the panel console.

Roadmap feature id: `round-13-leftovers` (roadmap "Next: round 14", item 1; architecture §20 R14-1).
Dependencies: none.

## What Changes

- An id that is not in the current tree is kept as the pending selection; the tab reads the tree once more and selects it when it appears, else says "This component is no longer on the page."
- Loading a profile checks every activity and span; a broken one gives "This file is not an Aurelia DevTools profile."
- The profiler e2e checks that `counter` is ranked, not that it is first; the order is unit-tested.
- Settings no longer scans when it opens: it shows the stored IDE by name. The scan runs when the user switches to the JetBrains preset and on "Search again".

Aurelia 1: same behaviour.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: MODIFIED "Shell selects a component by id"; ADDED "Unknown id waits for one more tree".
- `profiler-tab-ui`: ADDED "Profile file contents are checked".
- `devtools-settings`: MODIFIED "JetBrains IDE choice"; ADDED "No IDE scan when Settings opens".

## Impact

`src/panel/tabs/components-tab.ts`, `src/panel/panel-app.ts`, `src/panel/profile-file.ts`, `src/sidebar/components/settings-page.ts|html`, `src/shared/editor-link.ts` (`EditorPrefs.product`), `e2e/tests/profiler.spec.ts`, specs, user guide "Settings > Open in editor", Antora `settings.adoc`.
