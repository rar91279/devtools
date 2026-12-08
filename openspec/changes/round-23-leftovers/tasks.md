# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Reproduce

- [x] 1.1 Defect 1 (D1): write the e2e loop (25 fresh panels, Break widget checked after the tree shows, count missing `broken-widget` rows; 50 if 25 show none) and run it on the starting commit; record the count, which of D1 (a)-(c) holds, and the evidence here and in `design.md`.
  Before (`c9adbe8`): 0 of 25 (after the tree showed), 0 of 50 (racing the first tree read), 0 of 25 (6x CPU throttling), editor hook test without the workaround 25 of 25 passed. Not reproduced; none of (a)-(c) confirmed (design D1 result).
- [x] 1.2 Defect 2 (D2): write the e2e tight loop (about 4000 Timeline rows from counter clicks while recording, then compare the hook's `getTimeline(0).rows.length` with the panel's row count and the panel's summed `dropped`); record before numbers here.
  Before: hook 4001 rows, panel 500, stream dropped 3502 (`timeline-burst-devtools.spec.ts`).

## 2. Timeline

- [x] 2.1 Unit first (D2): a batch with `dropped > 0` causes one `getTimeline(lastSeq)` pull and no append past the gap; a `seq` gap does the same; a gap during a pull causes exactly one more; every row appears once.
- [x] 2.2 Implement D2 (`DevtoolsShell` passes `dropped` to the Timeline listener; `TimelineTab.onRows`).
- [x] 2.3 Unit first (D3): a repeated warning moved from above the view top leaves `scrollTop` unchanged; a new row above still shifts by one row.
- [x] 2.4 Implement D3; remove the `shortcut:` comment.

## 3. Inspector errors

- [x] 3.1 Unit first (D4): an error pushed while `getErrors` is pending stays after the answer; a pushed error also in the answer appears once; 300 errors keep the newest 200, newest first.
- [x] 3.2 Implement D4.

## 4. Tree row

- [x] 4.1 Unit first (not reproduced, so the panel-side refresh of the recorded default: an error naming an id without a row reloads the tree once): the case named in 1.1 (for (a): an error with a component id refreshes the tree observer once; for (b) or (c): the panel-side case).
- [x] 4.2 Implement the fix from D1.
- [x] 4.3 `open-in-editor-devtools.spec.ts`: check Break widget after the panel opens again and remove the workaround comment.

## 5. Close

- [x] 5.1 After: rerun 1.1 and 1.2 on the item's last commit; numbers here next to the before ones (target 0 missing rows, 0 rows short).
  After: Aurelia 2 0 of 25, Aurelia 1 0 of 5 missing rows; burst hook 4001, panel 4001 (stream dropped 3503), 0 rows short.
- [x] 5.2 E2E (open-in-editor-devtools 15 of 15 in a 53-test run with errors, inspector-devtools, components, panel-components-live; one errors.spec Aurelia 1 hook-only flake at detection, 3 of 3 green on rerun; timeline, timeline-navigation, timeline-long-list, timeline-store-links 24 of 24; v1 code not touched): `open-in-editor-devtools` hook test 15 of 15; `timeline`, `timeline-navigation-devtools`, `errors`, `inspector-devtools`, `components` specs green; Aurelia 1 specs three times if 4.2 touched v1 code.
- [x] 5.3 Sync specs `component-tree-ui`, `timeline-tab-ui`, `component-inspector`; `openspec validate round-23-leftovers --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Done (round 24 QA): approved, three findings, none to fix.
- [x] 5.5 `bun run build` so `dist/` is current. Done (round 24 QA): built after the QA run.
