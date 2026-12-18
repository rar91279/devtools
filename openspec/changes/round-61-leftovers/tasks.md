# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Cause in an unrecorded handler (fix first)

- [ ] 1.1 Design D1: failing unit test in `tests/hook-timeline.spec.ts` (publish then a row, event-bus layer, events off, performance track on); record its failure on HEAD in Results.
- [ ] 1.2 Design D2: `depth++` and `leaveHandler` only when an Events row was pushed; 1.1 passes.
- [ ] 1.3 Remove the warnings-only fast path; `tests/hook-timeline.spec.ts` and all `tests/hook-*.spec.ts` green; `build/hook.js` bytes before and after in Results.

## 2. One cause parent helper

- [ ] 2.1 Design D3: `causeParent` in `src/panel/tabs/origin-note.ts` with a unit test (parent, no parent, no cause); the Messaging, Store and Timeline getters use it; their tab specs green.

## 3. Check

- [ ] 3.1 `bun run lint`, `bun x openspec validate round-61-leftovers --strict`, Caused by e2e on both fixtures (`bun x playwright test --config=e2e/playwright.config.ts "Caused by"`), `bun run build`.
