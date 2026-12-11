# Design

## Context

HEAD `f854b500` (names binding, lines as read on `25bbcee5`). The v1 fixture (`e2e/fixtures/aurelia1-app/src/app.js:11-94`) has no `?many`, `?stress` or `?soak` page; the v2 fixture has all three (`aurelia-app/src/app.ts:52-56`, `app.html:90-95` and :143-146, `soak.ts`). These checks run on v2 only: `tree-stress-devtools.spec.ts:28`, `tree-virtualisation-devtools.spec.ts:36`, `search-cost-devtools.spec.ts:64`, `hook-size.spec.ts:65`, `inactive-components-devtools.spec.ts:121`, `soak.spec.ts:99`.

`collectV1` returns `controllers: undefined` (`tree.ts:361-370`), so on v1 every tree change runs `v1Owners.index` over every binding of the app while Track updates is on or the Profiler records (`tree.ts:395`, `install.ts:242-247`, `updates.ts:152-158`, `v1-bindings.ts:20-46`). A `repeat` of plain rows (`message-log.html:4`) adds no controller, so `recollect` returns before `emit` (`tree.ts:393`) and the new bindings are not indexed (`updates.ts:127-133`).

## Decisions

**D1 Fixture pages.** `app.js` query flags next to :11-12 and :46-48 and `app.html`: `?many=<n>` renders n `many-item` rows and a `last-item`; `?stress` adds the toggle the v2 stress page has; `?soak` runs `soak.js`, mirroring `aurelia-app/src/soak.ts`: every 50 ms an `ea.publish`, an aurelia-store dispatch and a bound value change. Same hint words as v2.

**D2 Start hook.** `?starthook` sets `canActivate` on the `HomePage` prototype in `main.js` before the app starts, so no other page or spec changes. Unverified: that aurelia-router sees a prototype hook set this way on the start page; the first e2e run checks it.

**D3 Specs.** Each spec takes a `{ name, url, version }` fixture list as `update-highlighting.spec.ts:147` does. `soak` stays opt-in (`SOAK_MINUTES`); no soak in the default suite.

**D4 Measure-gated patch.** Measure the `tree-changed` handler time (round 23 M1) for a stress toggle with Track updates and Events on, v1 and v2 the same hour, median of 7. If the v1 median is more than twice the v2 median and above 5 ms: `collectV1` returns `{ ids, controllers }`; `createV1BindingOwners` gains `indexFrom(added, parentOf)`, where the owner of an added controller is the nearest ancestor on the walk's `parent` chain for which `ownsTemplate` holds, and its host view is the parent's view in `v1Views(parent)` that lists it; `bindingsToPatch` on v1 indexes only the added subtrees. The full `index` stays the fallback when no list is passed. Otherwise the numbers are recorded and no code changes.

**D5 Rows without a component.** Failing unit test first. If it fails: on a Track updates miss on Aurelia 1, re-index once per tree-change generation, with a `WeakSet` of misses as `v1-timeline.ts:53-64` keeps, so a burst of misses costs one walk.

## Risks / Trade-offs

- [Wrong owner for an added subtree] It flashes the wrong box; the unit test compares `indexFrom` with a full `index` for nested elements, `if`, `repeat` and containerless elements.
- [Re-index on a miss costs a walk] At most once per tree-change generation, and only while Track updates is on.
- [Prototype hook unseen by the router] Then `?starthook` registers the hook through the route config instead; recorded here.

## Results

To be filled by the build: D4 before and after; v1 tree read and Components search on `?many=1000`; recording cost idle, Track updates, Timeline (Events) and Profiler on both fixtures when hook code changes; the v1 soak heap range against v2's (round 32: 6.93-7.31 MB); whether the opt-in Aurelia 1 "Reload and profile" measurement step still fails.
