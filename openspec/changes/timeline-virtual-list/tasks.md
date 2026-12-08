# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [x] 1.1 Write the M1-M4 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.
  Script: `C:/Users/user/AppData/Local/Temp/claude/0edd4bd9fdcc6608/015516c2-82b5-4902-87a6-ebecc272aa8f/scratchpad/r23/measure-timeline-virtual.spec.ts` (runs only when copied into `e2e/tests`). Headless, real DevTools, v2 fixture, Timeline shown. Before on `bd3ad7a`, after on `c34c8b4`.

  | Measure | Before | After |
  |---|---|---|
  | M1: append of one row with 5000 buffered, to its rendered row, median of 7 | 244 ms | 11.9 ms |
  | M2: panel heap after 5 minutes of `?soak`, Timeline recording and shown, buffer 5000 (5000 rows) | 84.2 MB, 5000 rows rendered | 51.3 MB (-39 %), 31 rows rendered |
  | M3: `.timeline-row` elements with 3000 rows | 3000 | 31 |
  | M4: filter typing (c, cl, cli, clic, click) with 5000 rows, median of 7 | 345 ms | 15 ms |

  M2 ran 5 minutes instead of 10: the 5000-row buffer is full after about 4 minutes of `?soak`, and the heap grows only with the buffer.
- [x] 1.2 List the e2e specs that find a Timeline row by text that may be off-screen with more than 300 rows (`timeline`, `timeline-navigation-devtools`, `timeline-store-links-devtools`, `reload-and-record-devtools`, others found by grep); note how each will reach it (filter or scroll).
  - Found by grep: also `aurelia1-devtools`, `csp-devtools`, `messaging-devtools`, `open-in-editor-devtools`, `workspace-devtools` and the docs screenshots. None of them records more than 300 rows, so every row they read is rendered and none needs a scroll or the filter.

## 2. Window

- [x] 2.1 Unit first (D1): with 5000 items and a 400 px list at most `ceil(400 / row) + 40` rows are rendered; 300 items render all and no spacer; scrolling moves the window; the spacer height equals the visible count times the row height.
- [x] 2.2 Decide D2 (shared helper or copy); implement D1.
- [x] 2.3 Unit first (D3): arrow keys past the window edge scroll and select; Home and "Show N new" reach the newest row; selection from another tab scrolls to a far row; the selected row stays selected across appends; the tab stop outside the window is forwarded.
- [x] 2.4 Unit first (D4): `aria-posinset` and `aria-setsize` right after scrolling and filtering.
- [x] 2.5 Unit first (D5): a row size change updates `rowHeight` in both lists; `.timeline-row` height is `var(--row)`. Implement; remove the tree view's `shortcut:` comment.

## 3. Docs

- [x] 3.1 User guide (Timeline) and Antora page: "Only the rows in view are on the page, so DevTools' own Find (Ctrl+F) finds only those; use Filter to find any row."

## 4. Close

- [x] 4.1 Measure after: M1-M4 on the item's last commit; numbers here next to 1.1. (see 1.1)
- [x] 4.2 E2E: the specs of 1.2 green; a new case fills 3000 rows and asserts fewer than 100 `.timeline-row` elements; docs screenshots unchanged beyond noise; full unit suite. Done by the round 23 QA: `bun test` 2853/2853, Playwright 567 passed, 1 failed (flaky, fixed in `cb8ceb4`), 1 skipped, Aurelia 1 specs 132/132 three times, docs screenshots 18/18 noise only, `prehook.js` 3753 bytes.
  - Done: the 1.2 specs and the new `timeline-long-list-devtools` (3000+ real rows, fewer than 100 rendered, End/Home reach both ends, a scrolled-down list keeps its place, Show N new) pass; Aurelia 1 Timeline cases pass twice. Screenshots have fewer than 300 rows, so they render as before and were not retaken. Left for QA: the full unit suite.
- [x] 4.3 Sync specs `timeline-tab-ui`, `component-tree-ui`; `openspec validate timeline-virtual-list --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings. Done: changes, 1 should-fix (keepPlace with several batches in one turn), fixed in `3eca36f`.
- [x] 4.5 `bun run build` so `dist/` is current.
