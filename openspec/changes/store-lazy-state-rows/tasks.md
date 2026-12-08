# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [x] 1.1 Write the M1-M3 script (design "Measurement") in the session scratch folder; run it on the commit this item starts from; write the numbers and the script name here.
  - Script `zz-measure-store-rows.spec.ts` (session scratch; copied into `e2e/tests/` for the run and removed after). The fixture's `?bigstate` only had a 1.5 MB string, which builds no rows, so `6014c17` adds "Add big list" (50 000 `{ id, name }` objects, about 1.6 MB). Records: `addRows`, `addBlob`, `@init`. M1: click `@init`, then time a click on `addRows` to the next frame (median of 7). M2: on `addRows`, set the find text to `row 4999n` and call `applyFind` (the 150 ms debounce skipped), time to the next frame (median of 7). M3: 50 selections alternating `addRows` and `addBlob`, then `HeapProfiler.collectGarbage` and `Runtime.getHeapUsage` on the panel.
  - Before (`6014c17`, extension at `b3639c0`): M1 42.5 ms, M2 45.3 ms, M3 28.6 MB.

## 2. Rows on demand

- [x] 2.1 Unit first (D1): a 50 000-item array state builds only the top-level rows and its first-level groups; an object with 1000 nested objects builds 1000 closed rows and no grandchildren; `canExpand` is right for empty and non-empty arrays and objects.
- [x] 2.2 Implement D1 in `store-format.ts`; remove the `shortcut:` comment.
- [x] 2.3 Unit first (D2): opening a closed row calls `expand-row` once and shows its children; opening it again does not call it; a row with a `debugId` still asks the host; expanded paths survive a new action.
- [x] 2.4 Implement D2 (`property-list` `expand-row` bindable, Store tab `buildChildren`).

## 3. Find and size

- [x] 3.1 Unit first (D3): the existing find tests on the state value give the same rows, counts and cap; a hit's children are closed and built on open.
- [x] 3.2 Implement D3.
- [x] 3.3 Unit first (D4): the summed total equals `JSON.stringify(state).length` on the existing size cases; reselecting a record does not stringify again.
- [x] 3.4 Implement D4.

## 4. Close

- [x] 4.1 Measure after: M1-M3 on the item's last commit; numbers here next to 1.1.
  - After (`891f64f`, two runs): M1 32.3 / 32.8 ms, M2 29.8 / 29.8 ms, M3 19.2 / 19.3 MB. M1 and M2 include waiting for the next frame (about 16 ms); what is left of M1 is mostly the Changes diff of the 50 000-item array, which this item does not touch.
- [x] 4.2 E2E: `store-devtools`, `timeline-store-links-devtools`, the `?bigstate` budget e2e green; Aurelia 1 Store specs three times.
  - `store-devtools` 11/11 (new: the big list opens group by group down to one item and find reaches it), `timeline-store-links-devtools` and `store.spec` green; the Aurelia 1 tests of both devtools specs 9/9 (three runs each). The budget e2e failed after the fixture change: it dispatched before the hook had attached to the store (attached on the Store tab's first read), so it now opens the Store tab first.
  - Found on the way and fixed (`dd185a1`): a big head record whose state was fetched after it arrived showed its rows without Find in state and the size line until reselected (`showFind` getter over an unobserved `in` check).
- [x] 4.3 Sync spec `store-tab`; `openspec validate store-lazy-state-rows --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings. Done (round 24 QA): approved, two findings, none to fix.
- [x] 4.5 `bun run build` so `dist/` is current.
