# Design

## Context

HEAD `bff9546` (names binding, lines not). Architecture §4: push through the stream (`window.postMessage` → content script → `runtime.sendMessage`), pull through `inspectedWindow.eval`; this change uses both as they are. No new `types.ts` member is planned; D1 may add one if the fix needs a stream event, and records it here.

- Tree: `tree.ts` `isActive` (:13) skips controllers whose `isActive` is false in `collectIds`/`visit` (:31); `createTreeObserver` re-collects 100 ms after a DOM mutation (`recollect`, :324-339) and emits `tree-changed` with the id diff.
- Stream: `stream.ts` `emit` drops the oldest queued event past `cap` (500) and the next batch carries `dropped` (:53-59). `DevtoolsShell.onHookEvents` (`devtools-shell.ts:505-512`) passes `dropped` to the Store and Messages listeners, not to the Timeline listener.
- Timeline tab: `append` (`timeline-tab.ts:635-650`) keeps rows with `seq > lastSeq`, runs `withoutRepeats` (:678-684, a repeated warning comes again with its id and a new seq and moves to the top), then `keepPlace` (:652-664) shifts `scrollTop` by every shown added row. `catchUp` (:523-541) pulls `getTimeline(lastSeq)`.
- Inspector: `loadErrors` (`inspector-view.ts:636-644`) and `notifyErrors` (:646-650); `ErrorEntry.id` is unique per page (`types.ts:615-616`); cap `ERROR_CAP` 200.

## Decisions

**D1 Failed activation row: reproduce, then fix the cause.** Task 1.1 runs an e2e loop: 25 fresh panels on the v2 fixture, check Break widget after the panel shows the tree, wait 3 s, count panels without a `broken-widget` row. It also records, for a missing case, what the hook's `getComponentTreeV2()` returns and whether a `tree-changed` event arrived after the check (from the page: a temporary counter in the test, not product code). Candidate causes, in the order to check:
(a) the only DOM mutation lands while the controller is still activating (`isActive` false), `recollect` skips it, and no later mutation comes, so the panel never asks again; fix: when the hook records an error with a component id (error-recording already resolves it) or a pending activation ends in failure, call the tree observer's `refresh()` once;
(b) the row is there but the panel drops it (for example the "Still activating" setting hides a controller that never finishes); fix in `components-tab.ts`;
(c) a race between the panel's first tree read and the first `tree-changed` (the first read answers before the widget exists, the diff arrives before the panel has a base); fix: the panel re-reads when a diff names an id it does not know (existing "Unknown id waits for one more tree" rule extended).
The design records which one held, with the before count, before the fix is written. If the cause is inside Aurelia's activation and the hook cannot see the controller at all, the item ships the refresh in (a) only if it helps, records the finding, and the defect goes back to the backlog (ASK USER default).

**D1 result (2026-12-08, HEAD `c9adbe8`).** Not reproduced: 0 of 125 fresh Aurelia 2 panels (25 with Break widget checked after the tree showed; 50 checked as soon as the panel app ran, racing the first tree read; 25 with the page under 6x CPU throttling; 25 runs of the editor hook test with its workaround removed) and 0 of 5 Aurelia 1 panels (Throw in attached). None of (a)-(c) could be confirmed. Shipped, as the recorded default: a panel-side refresh that covers (a) and (c) without hook or pre-hook bytes. `ComponentsTab.onErrors` reads the tree once (debounced like tree-changed) when an error names a component id the tree does not hold, the same rule pending activations already use. The defect stays in the backlog as a watch on `failed-activation-row-devtools.spec.ts`, which prints `getComponentTreeV2()` and the tree-changed count for a missing row.

**D2 result.** Reproduced with one synchronous loop of 2000 clicks (4001 rows): the panel ended with 500 rows, the stream reported 3502 dropped events, so the shortfall is stream drops. The QA run's ~200 came from a loop that yielded every 50 clicks. Also fixed by D2: a pull that answered after pushed rows had moved `lastSeq` past it lost the rows in between; a pushed gap now waits for the pull.

**D2 Stream gaps are pulled.** `DevtoolsShell` calls the Timeline listener as `(rows, dropped)`. `TimelineTab.onRows(rows, dropped)`: when `dropped > 0`, or the first fresh row's `seq` is greater than `lastSeq + 1`, it does not append and calls `catchUp()` instead (one in flight; a gap during a catch-up sets `again`, and one more catch-up runs when it ends). `catchUp` already reads `getTimeline(lastSeq)` and appends, so every row the hook still holds arrives once. The hook's own buffer eviction is reported by `getTimeline` as `dropped` and stays the "Dropped events notice". Seq numbers: `timeline.ts` numbers only recorded rows, so recorded rows are contiguous; a repeated warning takes a new seq (`known.seq = ++seq`) and keeps contiguity. The reproduce task (1.2) confirms that the 200 missing rows are stream drops (`dropped` sum in the panel equals the shortfall); if not, the design records the cause found.

**D3 Moved repeats keep the place.** `withoutRepeats` returns the repeats it removed from `items` with their old index; `keepPlace` subtracts the shown rows that sat above the view top (index below the first rendered row) from `shift`, since removing them already moved the list up by the same rows. The `shortcut:` comment goes.

**D4 Error load merge.** `loadErrors` keeps the entries pushed while it waits (`notifyErrors` still adds them), and on the answer builds the list from the loaded entries plus the pushed ones whose `id` is not in the answer, sorted newest first by `id`, capped at 200. The component-change guard stays.

## Measurement

Not a performance item. Before and after counts: defect 1 missing rows in 25 fresh panels (QA: 3-5); defect 2 rows short after the tight loop (QA: about 200 of 4000).

## Risks

- D1's cause is unknown; the reproduction may need more than 25 panels to show it. Task 1.1 runs 50 if 25 show none, and records that.
- D2 adds a pull after an overflow; under a sustained burst the tab could pull repeatedly. One pull in flight plus `again` bounds it to one pull after each overflowing batch.
