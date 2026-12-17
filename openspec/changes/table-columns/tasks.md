# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no hook or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Plain CSS with tokens; Components-header button style. Commit each finished task.

## 1. Measure

- [x] 1.1 Design D1 (a), (b), (c); record in design Results before any product edit, and say there if a measurement changes D3 or D6.

## 2. Preference

- [x] 2.1 Failing unit tests for `columnsPrefKey` and the parser (good value, bad JSON, unknown column, main column in `h`, non-finite width); design D2; they pass.

## 3. Elements

- [x] 3.1 Failing unit tests for `column-handle` (drag changes the value, arrow steps, Shift step, Home and double click reset, `aria-value*`, clamped to `min`/`max`).
- [x] 3.2 Design D4; register in `src/panel/main.ts`; 3.1 passes.
- [x] 3.3 Failing unit tests for `column-menu` (checkbox per column, main column checked and disabled, Reset columns, keyboard and Escape, opens on header `contextmenu`); design D6; they pass.

## 4. Tables

- [x] 4.1 Timeline (design D3, D5, D7): failing unit tests (drag sets `--col-*` without re-rendering rows, row height unchanged, hidden column class); then the change.
- [x] 4.2 Services, Profiler ranked list, Profiler waterfall name width, Profiler compare table, Memory table (design D7, D8), each with its unit test first.

## 5. E2e

- [x] 5.1 Real-DevTools e2e: drag and arrow keys on each listed table; hide and show from the button and from right-click; reopen DevTools and the widths and hidden columns stay; Reset columns; the panel at about 400 px wide has no overlap. Timeline and Services also on the v1 fixture. `scrollIntoViewIfNeeded` before every mouse drag.

## 6. Docs and check

- [x] 6.1 User guide and Antora pages for Timeline, Services, Profiler and Memory: one paragraph on resizing and the Columns menu; docs screenshot of the Timeline with a resized column (`e2e/docs/screenshots.spec.ts`), checked by eye.
- [x] 6.2 Keyboard and screen reader check (Tab reaches handles and the Columns button; handles announce their width); `bun x openspec validate table-columns --strict`.
