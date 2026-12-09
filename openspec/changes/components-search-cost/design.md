# Design

## Context

HEAD `6ef4acb` (product code as `bc19273`; names binding, lines not). `components-tab.ts` `searchTextChanged` (:761, debounced 150 ms) sets `filter`; `filterChanged` (:756) sets `query` and a new `search` object; `tree-view.ts` `searchChanged` (:177) calls `refresh` (:222), which runs `flatten` (:229-277: a new `TreeRow` per node, four `slice`s and an `ariaLabel` join per row, also for hidden rows) and rebuilds `visibleRows` and `positions`; `components-tab.ts` `searchMatches` (:669-671) and `router-tab.ts` (:510) read `treeView.matchIds` (`tree-view.ts:351`), a getter that Aurelia observes, so its dependency tracking walks the new row array through the proxy on every search. Suspects, not proven: subscriptions on discarded row objects kept by the getter observer; `recentTimers` (:237); the `windowRows` repeat (:280) re-creating views for every new row array.

## Decisions

**D1 Measure first.** E2E harness on the v2 fixture's `?many=1000` page in real DevTools, headless: the same search (`user`) set seven times, clearing between, `performance.now` from setting the text to the next frame after the debounce (the round 28 builder's method), median of three runs. Two heap snapshots of the panel target through the test's CDP session (`HeapProfiler.takeHeapSnapshot`, test code only, never the extension), after search 1 and after search 7, each after `HeapProfiler.collectGarbage`; the summary by constructor names the type whose count grows. Numbers into `tasks.md` and here.

**D2 Fix the cause.** Whatever D1 names gets a failing unit test that counts it (for example: after 20 `search` changes on a 1 000-node `tree-view` the number of live `TreeRow` objects reachable from the view, or of observer subscriptions, equals the number after 1). If observation of `matchIds` is the cause, `matchIds` becomes a plain field set in `refresh` (perf over idiom, user rule) and `searchMatches` reads the field; `router-tab.ts` follows. If nothing is retained (ASK USER default: fix the allocations anyway), D3 alone closes the note on the measured series.

**D3 Less work per search.** `flatten` keeps building the structure keyboard navigation needs (`positions`, `matchIds`, visible order) but computes the display-only parts (label slices around the match, `ariaLabel`) only for rows the virtual window renders, and reuses a row object when its node, depth, expansion and match did not change, so the `windowRows` repeat keeps its views. `TreeRow` identity rules where keyboard steps and the window depend on them stay as they are.

**D4 Done rule.** The series is flat (search 7 within 25% of search 1), a single `user` search is not slower than on the starting commit, and the panel heap after 50 searches is not higher than on the starting commit.

## Risks

`tree-view` is shared by the panel tree, the Elements pane, the Router tab and the Messaging tree: the existing unit suites of all four stay green unchanged, and the Router Find e2e runs once. Lazy display fields must be filled before a row is rendered or announced; the rendered unit test checks `aria-label` and `mark` on a row scrolled into the window.
