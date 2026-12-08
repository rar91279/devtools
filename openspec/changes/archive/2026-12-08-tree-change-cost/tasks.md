# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless (`bun run build`, then `bun x playwright test --config=e2e/playwright.config.ts <spec>`), never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size (3753) first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [x] 1.1 Write the M1 and M2 scripts (design "Measurement") in the session scratch folder; run each on HEAD, median of 7; write both numbers and the script names here.
  - Script: `measure-tree-change.spec.ts` in the session scratch folder (copied into `e2e/tests` only while it runs; `MEASURE=m1|m2|m3`). Headless, real DevTools, panel open, median of 7, on `3d8207c`.
  - M1 (page time from the hook's debounce timer to the end of its `tree-changed` handler, 200-row toggle on `?stress`, Track updates and the Events layer on): adding the rows 5.3 ms, removing them 0.9 ms.
  - M2 (`getComponentTreeV2` evals per minute of `?soak` with Timeline shown): 0, with 0 `tree-changed` per minute: `?soak` changes values only, never the tree, so the design's premise "one per burst" does not hold there.
  - M3 (added because M2 measures nothing): the same count per minute of `?stress` toggled every 2 s with Timeline shown: 30 reads for 30 `tree-changed`.
- [x] 1.2 Check Store, Router, Profiler and Memory tabs for reads on `tree-changed`; any that read join D4's dirty rule (list them here). None: only Components and Services listen to `tree-changed`, and Services already skips while hidden.

## 2. Hook

- [x] 2.1 Unit first (D1): `collectIds` equals `collectTree(...).ids` and `branches` on a nested, a shadow-root, a promise-branch and a late-composed tree. Implement; `collect` uses it.
- [x] 2.2 Unit first (D1): one mutation burst on a 200-controller tree walks the controllers once (spy on `walkControllers`).
- [x] 2.3 Read `binding-owners.ts` (D2); note here whether `index` needs `add`. No: `ownerOf` finds an unindexed binding's owner by the controller constructor, so the added-only patch skips `owners.index`. The added list also covers the view a controller sits in (`controller.parent`), so a listener in an `if` view next to a new element is patched.
- [x] 2.4 Unit first (D2): `timeline.onTreeChanged(added)` and `updates.onTreeChanged(added)` wrap a new binding class found only in an added controller and visit no other controller; with no list both walk everything. Implement; `install.ts` passes the added controllers.

## 3. Panel

- [x] 3.1 Unit first (D3): `syncTabActivity` calls `onTabActive(false)` and `onTabActive(true)` on tab switch, settings open and panel hide; Services, Messaging and Plugins unchanged.
- [x] 3.2 Unit first (D4, fake timers): three `tree-changed` events while inactive make no tree read; activation makes exactly one; the pending ticker does not run while inactive; navigation retries still run.
- [x] 3.3 Unit first (D5): rows arriving while inactive land in `items`, leave `newCount` and the scroll unchanged; activation scrolls once.
- [x] 3.4 E2E: with Timeline active, add 20 rows on the fixture, switch to Components: the new rows are there. Existing Components live, pending-activation and navigation-recovery specs green.

## 4. Close

- [x] 4.1 Measure after: M1 and M2 on the item's last commit, same method; both numbers here next to 1.1.
  - M1: adding the rows 5.3 → 3.4 ms, removing them 0.9 → 0.6 ms.
  - M2: 0 → 0 (not rerun: `?soak` has no tree change).
  - M3: 30 → 0 tree reads per minute while Timeline is shown (30 `tree-changed` per minute before and after).
- [x] 4.2 Full unit suite, full Playwright suite once, Aurelia 1 specs three times; pre-hook byte-identical. Done in this item: the touched unit files and e2e specs (round rule: QA runs the full suites), Aurelia 1 specs 43/43 three times, `prehook.js` 3753 bytes. `aurelia1-devtools` no longer waits for the hidden Components tree to have `user-detail` before following the Timeline link (the tab reads it when the link shows it). Done by the round 23 QA: `bun test` 2853/2853, Playwright 567 passed, 1 failed (flaky, fixed in `cb8ceb4`), 1 skipped, Aurelia 1 specs 132/132 three times, docs screenshots 18/18 noise only, `prehook.js` 3753 bytes.
- [x] 4.3 Sync specs `component-tree`, `component-tree-ui`, `timeline-tab-ui`; `openspec validate tree-change-cost --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings. Done: changes, 1 should-fix (walk the whole app when a promise branch swaps), fixed in `eb5c71a`.
- [x] 4.5 `bun run build` so `dist/` is current.
