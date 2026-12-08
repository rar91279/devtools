# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Reproduce

- [ ] 1.1 Defect 1 (D1): write the e2e loop (25 fresh panels, Break widget checked after the tree shows, count missing `broken-widget` rows; 50 if 25 show none) and run it on the starting commit; record the count, which of D1 (a)-(c) holds, and the evidence here and in `design.md`.
- [ ] 1.2 Defect 2 (D2): write the e2e tight loop (about 4000 Timeline rows from counter clicks while recording, then compare the hook's `getTimeline(0).rows.length` with the panel's row count and the panel's summed `dropped`); record before numbers here.

## 2. Timeline

- [ ] 2.1 Unit first (D2): a batch with `dropped > 0` causes one `getTimeline(lastSeq)` pull and no append past the gap; a `seq` gap does the same; a gap during a pull causes exactly one more; every row appears once.
- [ ] 2.2 Implement D2 (`DevtoolsShell` passes `dropped` to the Timeline listener; `TimelineTab.onRows`).
- [ ] 2.3 Unit first (D3): a repeated warning moved from above the view top leaves `scrollTop` unchanged; a new row above still shifts by one row.
- [ ] 2.4 Implement D3; remove the `shortcut:` comment.

## 3. Inspector errors

- [ ] 3.1 Unit first (D4): an error pushed while `getErrors` is pending stays after the answer; a pushed error also in the answer appears once; 300 errors keep the newest 200, newest first.
- [ ] 3.2 Implement D4.

## 4. Tree row

- [ ] 4.1 Unit first: the case named in 1.1 (for (a): an error with a component id refreshes the tree observer once; for (b) or (c): the panel-side case).
- [ ] 4.2 Implement the fix from D1.
- [ ] 4.3 `open-in-editor-devtools.spec.ts`: check Break widget after the panel opens again and remove the workaround comment.

## 5. Close

- [ ] 5.1 After: rerun 1.1 and 1.2 on the item's last commit; numbers here next to the before ones (target 0 missing rows, 0 rows short).
- [ ] 5.2 E2E: `open-in-editor-devtools` hook test 15 of 15; `timeline`, `timeline-navigation-devtools`, `errors`, `inspector-devtools`, `components` specs green; Aurelia 1 specs three times if 4.2 touched v1 code.
- [ ] 5.3 Sync specs `component-tree-ui`, `timeline-tab-ui`, `component-inspector`; `openspec validate round-23-leftovers --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.5 `bun run build` so `dist/` is current.
