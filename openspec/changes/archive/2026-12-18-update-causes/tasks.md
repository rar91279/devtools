# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. `spike/caused-by` is read with `git show 20b163f1` only, never merged or cherry-picked. Commit each finished task.

## 1. Measure

- [x] 1.1 Design D1 (a), (b), (c) on both fixtures; record in design Results before any product edit, and say there if a measurement changes D3.

## 2. Hook

- [x] 2.1 Failing unit tests in `tests/hook-timeline.spec.ts` for the `timeline-recording` scenarios (later rows carry the cause, second event is its own cause, one parent level, cause ends with the task, no `causedBy` in `detail`).
- [x] 2.2 Design D2 types and D3 in `src/hook/timeline.ts`; 2.1 passes.
- [x] 2.3 Failing unit tests in `tests/hook-updates.spec.ts` (write keeps its cause in `recent` and `last`; no cause key when none is held); design D4 in `updates.ts` and `install.ts`; they pass.

## 3. Timeline tab

- [x] 3.1 Failing unit tests for "Caused by" (link selects the row, dropped cause, no raw key in property list or Copy, parent shown).
- [x] 3.2 Design D5; 3.1 passes.

## 4. Recent updates and badge

- [x] 4.1 Failing unit tests: link in the panel calls `showTimelineRow`, plain text in the Elements and Sources panes, hint while not recording, badge title names the cause.
- [x] 4.2 Design D6 and D7 (`showTimelineRow` in `panel-app.ts`, `.recent-update-cause` rule in `reactivity.css`, badge title in `components-tab.ts`); 4.1 passes.

## 5. E2e

- [x] 5.1 Real-DevTools e2e on the v2 and the v1 fixture: Caused by in Event detail selects the click row; Recent updates "after click …" link selects the row in the panel; two quick clicks on different buttons give two causes; the hook's publish row carries the click row id.

## 6. Docs and check

- [x] 6.1 User guide (Timeline and Recent updates) and the Antora Timeline and inspector pages: what a cause is, the hint, the limits (one task, Timeline recording only).
- [x] 6.2 Design Results: `build/hook.js` and pre-hook bytes; `HOOK_MEASURE` A/B against `ea3d813d` (Timeline recording with Track updates on, 20 added users) by QA; `bun x openspec validate update-causes --strict`. Done by the round 57 QA: hook 245,190 bytes (+648), pre-hook 3,737 bytes, A/B within the run-to-run spread (roadmap "round 57" status).
