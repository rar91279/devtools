## Context

Code read on HEAD `42aad847`.

- `components-tab.ts`: `onTreeChanged()` sets `treeStale` while inactive, else schedules `scheduleReload()` (throttle, 100 ms) unless `treeTimer` is set; `loadComponentTree()` counts reads (`treeReads`) and applies a snapshot by id. `onTabActive(false)` returns after `stopPendingTicker()` and leaves `treeTimer` running.
- Hook: `createTreeObserver` (`src/hook/tree.ts`) debounces `tree-changed` pushes through a `MutationObserver` and `diffIds`; the `if` in the fixture caches its view, so the shown again `toggled-panel` may keep its controller and its `aui-N` id.
- `inspector-view.ts:886` `Promise.all([getRecentUpdates(key), configureTimeline()])`; `install.ts` `getRecentUpdates: updates.recent`; `configureTimeline(cfg?)` runs `timeline.configure`, `plugins.syncTimeline`, and may `unwrapWarn()`.

## Decisions

**D1 Measure first (task 1), before any product edit.** Reproduce D2 on both fixtures (built, spare ports, real DevTools through `e2e/helpers/devtools-cdp.ts`, the failing test run 10 times). Log per run, with timestamps: each `tree-changed` push the panel receives (its added and removed ids), each `loadComponentTree` start and finish with its `treeReads` number, and whether the read finishing last started before the last push. Expected suspects, in order: (a) a read that started before the show finishes after a newer read and overwrites it (no "latest read wins" check); (b) the hook's observer sees hide and show in one batch, `diffIds` finds no change and sends no push; (c) a push arrives while `treeTimer` is set and the throttle drops it without a trailing read. Record in Results which one it is. If none of them, stop and write the log into Results and the backlog row; do not guess a fix.

**D2 Fix by cause.** (a) apply a snapshot only if its read is the latest started (`started === this.treeReads`), the same rule the search uses; (b) push a `tree-changed` when the set of rendered controllers changed even if the ids are the same (attached state), or emit removal and addition separately; (c) a push during a pending throttle sets a `trailing` flag and the timer reads once more. Only the fix D1 points at is built.

**D3 Hidden tab.** `onTabActive(false)`: if `treeTimer` is set, clear it, set it to null and set `treeStale = true`, so the tree is read once when shown (the existing path). Same for the panel hidden event (`PANEL_VISIBILITY_EVENT`) if it calls `onTabActive`.

**D4 Recording in one read.** `install.ts` `getRecentUpdates(id)` returns the error unchanged, else `{ updates, recording }` where `recording` is the Timeline config's current value, read through a read-only getter on the timeline (add `get recording()` to `createTimeline` if none exists; no `configure()`); `RecentUpdatesResult` in `types.ts`; `SidebarDebugHost.getRecentUpdates` returns it; `inspector-view` sets `recentUpdates` and `timelineRecording` from the one result and no longer calls `configureTimeline()`. A hook from an older build (stale hook notice) returns an array: treat an array as `{ updates: array, recording: true }` so no wrong hint shows.

## Results

To be filled by task 1 (D1) and task 4.

## Risks

- D1 may find a hook-side cause (b); then `build/hook.js` changes and QA's `HOOK_MEASURE` A/B covers it.
