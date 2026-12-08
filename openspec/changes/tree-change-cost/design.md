# Design

## Context

HEAD `44e6b4e` (names binding, lines not). `tree.ts`: `collectTree` (walks with `walkControllers`, then `scanDom` for late-composed controllers, builds a `ComponentNode` per controller with `inShadowRoot`, `branchOf` and the optional `annotate`); `createTreeObserver` `collect` (v2 calls `collectTree`, v1 `collectV1`) and `recollect` (diffs ids with `diffIds`, emits `tree-changed` with `{ added, removed }` when ids or `branches` changed). `install.ts` tree observer `emit`: drops removed watchers and update entries, `stream.emit`, then `timeline.onTreeChanged()`, `updates.onTreeChanged()`, `overlay.onTreeChanged()` (a cache reset, round 22). `timeline.ts` `patchEvents` loops `bindingControllers()` and wraps each listener binding's prototype once (`wrapOnce`). `updates.ts` `patch` loops `owners.index(roots)` and wraps each binding prototype's `updateTarget` once. Panel: `panel-app.ts` `syncTabActivity` calls `onTabActive()` on Services, Messaging and Plugins only; `components-tab.ts` `scheduleReload` (on `onTreeChanged`, 100 ms debounce; navigation retries with `NAVIGATION_RETRY_MS`) and `pendingTicker` (`PENDING_TICK_MS`); `timeline-tab.ts` `onRows` appends, re-selects, evicts, scrolls when `atTop`, else raises `newCount`. Architecture §4 contracts (pull through `inspectedWindow.eval`, push through the stream) are unchanged.

## Decisions

**D1 Ids-only walk.** `collectIds(roots, getId): { ids, shadowRoots, branches }` next to `collectTree`, using the same `walkControllers`, the same `scanDom` pass and the same `seen`/`isActive` rule, but no `ComponentNode`, no `annotate`, no `inShadowRoot`; it also returns the walked `controllers` so the patches can use the added ones. `collect` uses it. A unit test runs both on the same trees (nested, shadow root, promise branch, late composed) and expects equal `ids` and `branches`.

**D2 Patches on added controllers.** Both patches wrap prototypes, so after the first full walk only a controller with a binding class not yet wrapped matters. `timeline.onTreeChanged(added?: Controller[])` and `updates.onTreeChanged(added?: Controller[])` patch only those controllers' bindings when the list is given; with no list (activation, `au-started`, layer or Track updates turned on, profiler start) they walk everything as today. `install.ts` passes the controllers of `diff.added` from D1's result (no `getControllerByInstanceId` lookup per id). `timeline.onTreeChanged` keeps its other work (`forgetV1Misses`, `misses` reset, `pushPageLoad`, `ensurePatches`). The first task reads `binding-owners.ts`: if `ownerOf` already re-indexes on a miss, the added-only patch skips `owners.index`; otherwise `index` gains `add(controllers)` and the full rebuild stays for the no-list case.

**D3 Every tab hears its activity.** `syncTabActivity` calls `onTabActive(active: boolean)` on every mounted tab that has it, with `active = activeTab === id && visible && !settingsOpen`. Existing `onTabActive()` callers (Services, Messaging, Plugins) keep their behaviour for `true` and ignore `false`.

**D4 Components defers.** `scheduleReload(delay)` on a tree change: `if (!this.active) { this.dirty = true; return; }`. `onTabActive(true)` reloads once when `dirty`. Navigation retries keep running while inactive (they recover from a page change and stop on their own). The pending ticker is cleared on `onTabActive(false)` and started again by `rebuildItems` on activation.

**D5 Timeline while hidden.** `onRows` while inactive: append to `items`, evict, re-point `selected`; no `scrollToTop`, no `newCount`. `onTabActive(true)` scrolls to the top once if it was at the top before hiding, else leaves the scroll and sets `newCount` to the rows added while hidden.

## Measurement

Before and after, the RC1 QA method (headless, real DevTools, panel open, median of 7): (M1) page time from the mutation to the end of the `tree-changed` handler (`recollect` plus both patches) for a 200-row toggle on the v2 fixture with `?stress`, Track updates and the Events layer on; (M2) panel `getComponentTreeV2` evals during one minute of `?soak` with Timeline active (wrap `chrome.devtools.inspectedWindow.eval` in the panel target and count). Scripts live in the session scratch folder and are named in `tasks.md`.

## Risks

- A missed patch on an added controller loses Events or Track updates rows for it: the full walk on layer turn-on and the unit test on `added` guard it.
- A dirty Components tab shows the old tree for one read after activation (the 100 ms debounce): accepted.
