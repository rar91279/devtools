## Why

Round 57 QA and its ponytail review left three issues (roadmap "round 57" status, backlog "## Round 58" item 1):

- D2 (pre-existing, also on `ea3d813d`): after a quick hide and show of the fixture's `toggled-panel`, the Components tree can stay without the row for more than 5 s (`e2e/tests/panel-components-live.spec.ts` "a selected component removed by the if shows the stale header ..." fails 3 of 5; `inactive-components-devtools` on Aurelia 1 once in the suite).
- The Components tab's scheduled tree reload (`treeTimer`, `src/panel/tabs/components-tab.ts`) still fires after the tab is hidden: `onTabActive(false)` stops the pending ticker but not the timer, so a hidden tab reads the tree once more.
- `inspector-view` `loadRecentUpdates` calls `configureTimeline()` with no arguments only to read whether the Timeline records. That re-runs `configure()` side effects in the hook (`plugins.syncTimeline`, `unwrapWarn`) and costs a second eval per refresh.

## What Changes

- Find the cause of D2 first (measure first, design D1), then fix it at its root; the test stays as it is.
- Hiding the Components tab cancels a pending tree reload and marks the tree out of date, so it is read once when shown again.
- `getRecentUpdates` returns `{ updates, recording }` in one read; `inspector-view` stops calling `configureTimeline()`.

Aurelia 1: the tree path and the recent-updates path are shared; D2 is checked on both fixtures.

## Capabilities

### Modified Capabilities
- `component-tree-ui`: no tree read while the tab is hidden, including a reload already scheduled; a quick hide and show ends with the row in the tree.
- `component-update-highlighting`: the cause hint reads the recording state from the recent-updates read.

## Impact

- `src/panel/tabs/components-tab.ts` (`onTabActive`, and wherever D1 points), `src/hook/install.ts` (`getRecentUpdates`), `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/components/inspector-view.ts`, `src/shared/types.ts`.
- Unit tests `tests/components-tab*.spec.ts`, `tests/inspector-view.spec.ts`, hook tests for `getRecentUpdates`; e2e `panel-components-live`, `inactive-components-devtools` on both fixtures.
- No new dependency, permission or manifest change; no pre-hook change.
