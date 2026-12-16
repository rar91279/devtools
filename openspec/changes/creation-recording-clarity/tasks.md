# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [x] 1.1 Design D1 on the v2 fixture as Vite dev server (spare port) and as production build, and on the v1 fixture; record the frame URL tables in design Results.
- [x] 1.2 From 1.1, decide which of D3 (a), (b), (c) are needed and write the decision into Results before any product edit.

## 2. Sampling (G)

- [x] 2.1 Failing unit test "First creation sampled"; grep the creation tests for sample counts that move.
- [x] 2.2 Design D2 in `src/hook/creations.ts`; 2.1 and "Ten bindings sampled once" pass.

## 3. Chips, empty state and Stop (F, G)

- [ ] 3.1 Failing unit tests "Chips", "Empty kind", "Stop label".
- [ ] 3.2 Design D5 (`totals` bindable, chip text, `emptyText`) and D6; 3.1 passes.

## 4. Framework frames and creator (H)

- [ ] 4.1 Failing unit tests "Framework-only stack", "Creator named", "No editor on a framework frame", and `frameworkArea` cases for the URLs 1.1 found.
- [ ] 4.2 Design D3 (the parts 1.2 chose) and D4; 4.1 passes; the existing merge and filter tests stay green. Check the Profiler record button follows "Stop" (D6) and change nothing if it does.
- [ ] 4.3 E2e in `memory-creations-devtools.spec.ts` on both fixtures: "Record and stop" asserts the Stop label; "Framework frames recognised on both fixtures"; "Frame opens in Sources" still passes (the v1 variant now selects an app frame or is dropped if 1.1 shows v1 has none, recorded in Results).

## 5. Docs and check

- [ ] 5.1 User guide and Antora Memory page: Stop label, "Views 1 of 4" chips, first creation sampled, Framework cells, the creator line, Editor only on app frames.
- [ ] 5.2 Design Results (`build/hook.js` size; `HOOK_MEASURE` A/B of a recording against `7ff29e79`); manual checklist lines in `docs/team/backlog.md` round 55; `bun x openspec validate creation-recording-clarity --strict`.
