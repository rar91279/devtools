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

**D1 (2026-12-18, v2 fixture, bridged panel, 10 + 8 + 6 runs of the "stale header" steps with the panel's pushes and reads and the page's hook messages logged): cause (b).** Failing runs (6 of 10, 2 of 8) all have the same log: the row click starts a tree read about 70 ms in, after the hide click, so that read already has no `toggled-panel` row; the show click follows within the hook's 100 ms debounce, so `recollect` runs once after both, `diffIds` finds the same ids (the `if` keeps its cached view, controller and `aui-N`) and no `tree-changed` is sent at all. Nothing then corrects the read the panel made in between; an extra hide and show 5 s later is pushed normally. Passing runs have the hide push about 300 ms in and the show push after the show click. Not (a): `loadComponentTree` already drops a read that is not the latest started (`started !== this.treeReads`), and every logged read was the latest. Not (c): every push found `treeTimer` unset and was followed by one read.

**D2 fix:** the tree observer gets `flush()`: a tree read (`getComponentTreeV2`) during a pending burst diffs that burst at once, so the removal is pushed then and the show is diffed against what the read saw. With no burst pending it does nothing (no extra walk). After the fix: the measuring steps 20 of 20 (the race hit in 2 runs, each now pushing the removal at about 190 ms and the addition at about 330 ms), "stale header" 10 of 10, `inactive-components-devtools` toggled panel 22 of 22 on Aurelia 1 and 21 of 22 on Aurelia 2 (the one failure is `showPanel` not finding the Aurelia panel in DevTools, before any tree step).

**D3:** a pending navigation retry is kept when the tab is hidden (`navigationRetries` set), since the hidden-tab change of `d9b98db5` keeps those retries running on purpose; only a scheduled tree-change read is dropped.

**D4:** `getRecentUpdates` answers `{ updates, recording }` (`recording` through the new read-only `timeline.recording` getter); the inspector makes one host call per refresh and no `configureTimeline` call. A hook error also counts as recording, so no hint shows. `build/hook.js` 245 190 bytes before this change (HEAD `2fddfe13` build), 245 343 bytes after (D2 and D4), +153 bytes. Recent-updates e2e: `update-causes-devtools` on both fixtures, `update-highlighting-devtools` "Updates says tracking is off" (Aurelia 2) and `aurelia1-devtools` "Track updates flashes counter" (Aurelia 1) pass; the last two now also check the hint.

## Risks

- D1 may find a hook-side cause (b); then `build/hook.js` changes and QA's `HOOK_MEASURE` A/B covers it.
