# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times.

## 1. Baseline

- [x] 1.1 On the starting commit: Check for leaks result and time (v2 route round trip, median of 7) and recording cost idle and Profiler recording (RC1 method), both fixtures; numbers in `design.md` Results.
- [x] 1.2 Record the `.deref()` call sites of `src/hook` as `file:function` with a reason each (D4).

## 2. Site list test

- [x] 2.1 `tests/hook-weakref-sites.spec.ts` (D4): passes on the tree; a planted extra `.deref()` in a fixture string fails with its file and function.

## 3. Guard

- [x] 3.1 Failing unit tests: in the second trip `getControllerByInstanceId(removedId)` returns `null` and that id's `deref` spy is not called; a live id resolves; after `finish` and after `cancel` the removed id resolves again while alive; `findByViewModel` in the second trip does not deref a removed id; outside a check nothing changes.
- [x] 3.2 `isHeldOut` in `createLeakCheck` (D1), the late-bound check in `getStoredController` (D2).

## 4. E2E

- [x] 4.1 Extend `leak-check-devtools.spec.ts` "does not report a route component that was inspected and had a value expanded": the removed route component stays selected with a value expanded during Start again, and the report stays empty; v2 and v1.
- [x] 4.2 `leak-check-devtools.spec.ts` and `leak-check-hook.spec.ts` on both fixtures; Aurelia 1 specs three times.

## 5. Docs and close

- [x] 5.1 Guide Memory, Check for leaks (one sentence); Antora `memory.adoc` the same.
- [x] 5.2 Re-measure 1.1; numbers here and in `design.md`.
- [x] 5.3 `openspec validate leak-check-weakref-guard --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Ticked at archive: the review ran as the round 32 workflow step after the item. The false leak report the round 32 QA saw under full-suite load goes to round-32-leftovers (a).
- [x] 5.5 `bun run build` so `dist/` is current.
