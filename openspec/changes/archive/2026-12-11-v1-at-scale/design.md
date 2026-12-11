# Design

## Context

HEAD `f854b500` (names binding, lines as read on `25bbcee5`). The v1 fixture (`e2e/fixtures/aurelia1-app/src/app.js:11-94`) has no `?many`, `?stress` or `?soak` page; the v2 fixture has all three (`aurelia-app/src/app.ts:52-56`, `app.html:90-95` and :143-146, `soak.ts`). These checks run on v2 only: `tree-stress-devtools.spec.ts:28`, `tree-virtualisation-devtools.spec.ts:36`, `search-cost-devtools.spec.ts:64`, `hook-size.spec.ts:65`, `inactive-components-devtools.spec.ts:121`, `soak.spec.ts:99`.

`collectV1` returns `controllers: undefined` (`tree.ts:361-370`), so on v1 every tree change runs `v1Owners.index` over every binding of the app while Track updates is on or the Profiler records (`tree.ts:395`, `install.ts:242-247`, `updates.ts:152-158`, `v1-bindings.ts:20-46`). A `repeat` of plain rows (`message-log.html:4`) adds no controller, so `recollect` returns before `emit` (`tree.ts:393`) and the new bindings are not indexed (`updates.ts:127-133`).

## Decisions

**D1 Fixture pages.** `app.js` query flags next to :11-12 and :46-48 and `app.html`: `?many=<n>` renders n `many-item` rows and a `last-item`; `?stress` adds the toggle the v2 stress page has; `?soak` runs `soak.js`, mirroring `aurelia-app/src/soak.ts`: every 50 ms an `ea.publish`, an aurelia-store dispatch and a bound value change. Same hint words as v2.

**D2 Start hook.** `?starthook` sets `canActivate` on the `HomePage` prototype in `main.js` before the app starts, so no other page or spec changes. Unverified: that aurelia-router sees a prototype hook set this way on the start page; the first e2e run checks it.

**D3 Specs.** Each spec takes a `{ name, url, version }` fixture list as `update-highlighting.spec.ts:147` does. `soak` stays opt-in (`SOAK_MINUTES`); no soak in the default suite.

**D4 Measure-gated patch.** Measure the `tree-changed` handler time (round 23 M1) for a stress toggle with Track updates and Events on, v1 and v2 the same hour, median of 7. If the v1 median is more than twice the v2 median and above 5 ms: `collectV1` returns `{ ids, controllers }`; `createV1BindingOwners` gains `indexFrom(added, parentOf)`, where the owner of an added controller is the nearest ancestor on the walk's `parent` chain for which `ownsTemplate` holds, and its host view is the parent's view in `v1Views(parent)` that lists it; `bindingsToPatch` on v1 indexes only the added subtrees. The full `index` stays the fallback when no list is passed. Otherwise the numbers are recorded and no code changes.

**D5 Rows without a component.** Failing unit test first. If it fails: on a Track updates miss on Aurelia 1 for a target in the document, re-index at once, at most once per task, with a `WeakSet` of misses as `v1-timeline.ts:53-64` keeps, so a burst of misses costs one walk. (Planned as once per tree-change generation; changed in the build, because plain rows bring no tree change, so a second batch of rows would never be indexed.)

## Risks / Trade-offs

- [Wrong owner for an added subtree] It flashes the wrong box; the unit test compares `indexFrom` with a full `index` for nested elements, `if`, `repeat` and containerless elements.
- [Re-index on a miss costs a walk] At most once per task, only while Track updates is on, only for a target in the document (a view's first writes happen before it is inserted and wait for its tree change), and never again for a binding a walk left unknown.
- [Prototype hook unseen by the router] Then `?starthook` registers the hook through the route config instead; recorded here.

## Results

Measured 2026-12-11, headless, real DevTools, panel open, median of 7, the same hour, interleaved B1 (new hook), A1 (starting commit `b96575fd` `src/hook/updates.ts`), B2 (new hook). Scripts: `TREE_CHANGE_MEASURE=1` in `tree-stress-devtools.spec.ts`, `HOOK_MEASURE=1` in `hook-size.spec.ts`, `SEARCH_COST_MEASURE=1` in `search-cost-devtools.spec.ts`.

**D4 (tree-change handler, 200-row toggle on `?stress`, Track updates and Events on), two rounds each:**

| | v2 adding | v2 removing | v1 adding | v1 removing |
| --- | --- | --- | --- | --- |
| B1 | 2.6 / 2.7 ms | 0.5 / 0.5 ms | 2.3 / 2.4 ms | 0.6 / 0.6 ms |
| A1 | 2.4 / 2.6 ms | 0.5 / 0.4 ms | 2.4 / 2.5 ms | 0.6 / 0.5 ms |
| B2 | 2.5 / 2.6 ms | 0.5 / 0.5 ms | 2.7 / 2.3 ms | 0.6 / 0.6 ms |

B1 here ran on `f3d0ccfd` (the deferred miss walk); the stress toggle never reaches the miss path on either version. The v1 median is about the v2 median and far below 5 ms, so the bar is not met: the added-only patch (D4, task 3.2) was **not built**. On the fixture's `?stress` page the full v1 index is cheap because the app holds few bindings besides the toggled rows.

**D5:** the failing unit test (1.1) failed on the starting commit, as did the new e2e (Expected 2, Received 0). Built as a miss walk: a miss on a binding whose target is in the document re-indexes at once, at most once per task; a binding still unknown after a walk never walks again. A first deferred version (next task) lost each new row's first update, so it walks at once instead.

**Tree read and Components search on `?many=1000`:** tree read v1 3.2 / 3.7 / 3.0 ms (B1 / A1 / B2), v2 4.7 / 5.4 / 6.0 ms. One user search, median of 7: v2 3 / 3 / 4 ms, v1 4 / 4 / 5 ms. The seven-search check passes on both fixtures.

**Recording cost (500 counter clicks, idle / Timeline / Profiler, ms):** v2 B1 4.5 / 8.1 / 5.4, A1 5.6 / 8.8 / 5.4, B2 5.1 / 7.9 / 4.4; v1 B1 3.0 / 6.0 / 3.1, A1 3.0 / 5.9 / 3.2, B2 2.9 / 6.9 / 3.3. No change beyond noise; the counter's bindings are indexed, so the miss path never runs there. Track updates on its own was not timed by these scripts; the D4 numbers above are with it on. Install 20 ms and heap after install 4.85 MB (v2) and 4.32 MB (v1) on both builds; hook.js 229606 → 229820 bytes. The pre-hook stays 3.75 kB.

**Aurelia 1 "Reload and profile" measurement step:** still flaky: it failed once in B1 (the record button still said Stop when the next run started) and passed in A1 and B2 (v1 1053 / 1040 ms to the first activity).

**Start hook (D2):** the prototype `canActivate` set in `main.js` is seen by aurelia-router; Reload and profile on `?starthook` lists `canActivate()`.

**Soak (10 minutes each, both fixtures, new hook, Track updates, Timeline, Profiler and Performance track on):** both passed. Page heap after collection v2 6.95-7.26 MB (round 32: 6.93-7.31 MB), v1 6.48-6.95 MB, no upward trend; panel heap v2 16.6-17.7 MB, v1 18.2-20.1 MB; every cap held; Components refresh 7-13 ms.
