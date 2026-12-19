## Context

Code read on HEAD `d22b03f7`.

- `src/hook/timeline.ts:675` `recordWarning` keeps one row per distinct text in `warnings` (a `Map<string, TimelineRow>`, at most 200), raises `count` on a repeat and pushes the row again with the same id; a new row takes `componentOf(current)` (`componentId`, `componentName`). `clear()` resets `warnings`.
- The lifecycle wrapper sets `current` whenever it runs, and it always runs because `deps.onError` is set (error recording), so the owner is known while the Warnings layer records.
- `src/panel/tabs/components-tab.ts` `badgesOf(node, updates, errors, …)` adds `errorBadge(count)`; `errorCounts` is pulled with `getErrorCounts()` on attach (`pullErrorCounts`) and raised by pushed `error` events (`onErrors`), keyed by `frameKey`.
- `DevtoolsShell.onHookEvents` hands pushed `timeline` rows to `timelineListeners`.
- Warnings are captured only while the Timeline records with the Warnings layer (`configureTimeline` wraps `console.warn` then, and unwraps it after).

## Verify first

1. On both fixtures: record the Timeline, press "Warn twice" (the fixtures' only warning source per round 61), and check the Warning row's `componentId` is a node of the Components tree (`app` on both). Record in Results.
2. Check that a pushed repeat (same row id, higher `count`) reaches `timelineListeners` while the Timeline tab is not the active tab.

## Decisions

**D1 Hook (about 100 bytes).** `warningCounts()` on the timeline: for each row in `warnings` with a `componentId`, add its `count` (default 1). Exposed as `getWarningCounts` beside `getErrorCounts`. No new state.

**D2 Badge.** `warningBadge(count)`: text and word "N warnings" ("1 warning"), `count: true`, class `count warnings`, title "N Aurelia warnings recorded by the Timeline" ("1 Aurelia warning …"); in the accessible name like the error badge; after the error badge. Colour: the existing `--warn` token (light and dark already in `tokens.css`). Badge words are not searchable, as for errors.

**D3 Counts in the panel.** `warningRows: Map<rowId, { key, count }>` in the Components tab; the badge map is the sum per `frameKey(componentId)`. Pull with `getWarningCounts()` when the tab attaches (merged like `pullErrorCounts`, taking the larger number); pushed `timeline` rows of layer `warnings` with a `componentId` set `warningRows[row.id]`. Timeline Clear (the Timeline tab's `clear()` calls a shell method that tells the Components tab; one line each) and page navigation empty both. No timer; rebuilds go through the existing `rebuildItems`.

**D4 Byte budget.** 100 (stop line 250). Measured after D1; above the stop line, look for a cut without behaviour change, else stop and record.

New `types.ts`: none (`Record<string, number>` as for errors). Contracts (architecture.md section 4): one new pull method; the push uses the existing `timeline` event.

## Results

- Verify first 1 and 2: settled by reading code, not by a run (Developers do not run e2e this round). The fixtures' Warning row names `app` on both (round 61 e2e, `timeline.spec.ts` and `aurelia1-devtools.spec.ts`). `DevtoolsShell.onHookEvents` hands every pushed `timeline` row to `timelineListeners` whatever tab is shown, and the Components tab subscribes while attached; QA's "Warning badge in Chrome" run (`warning-badges-devtools.spec.ts`) confirms both.
- D1: `warningCounts()` in `timeline.ts`, `getWarningCounts: timeline.warningCounts` in `install.ts`. build/hook.js 247,953 to 248,096 (+143, under the 250 stop line; 1,704 left under the 249,800 bar). Prehook and hook-plugins.js unchanged.
- D2 and D3 as designed: `warningBadge` after `errorBadge`; the tab keeps `pulledWarnings` and `warningRows` and shows per key the larger of the pulled count and the sum of pushed rows. Timeline Clear calls `shell.onTimelineCleared()`, which the panel forwards to the Components tab. Badge colour from `--warn` in `component-tree.css`.
- Known limit: a warning row the Timeline buffer drops keeps its pushed count in an open Components tab until Clear or navigation; a reattached tab pulls the hook's smaller answer.
