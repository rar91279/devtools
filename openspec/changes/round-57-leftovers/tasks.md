# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure first (D2 cause)

- [x] 1.1 Design D1 on both fixtures; record the cause and the log summary in Results. Stop and report if none of (a), (b), (c) fits.

## 2. D2 fix

- [x] 2.1 Failing unit test for the cause found in 1.1 (for (a): an older read finishing after a newer one does not overwrite it; for (c): a push during the throttle gives one trailing read; for (b): hook tree observer test for hide and show in one batch).
- [x] 2.2 Design D2 for that cause only; 2.1 passes; `panel-components-live` "stale header" 10 of 10 and `inactive-components-devtools` 3 of 3 on Aurelia 1.

## 3. Hidden tab

- [x] 3.1 Failing unit test: a push schedules a reload, the tab is hidden before 100 ms, no read happens; showing the tab reads once.
- [x] 3.2 Design D3; 3.1 passes.

## 4. Recording in one read

- [ ] 4.1 Failing unit tests: `getRecentUpdates` returns `{ updates, recording }`; `inspector-view` makes one host call per refresh and shows the hint only when `recording` is false; an array result shows no hint.
- [ ] 4.2 Design D4; 4.1 passes; the inspector recent-updates e2e on both fixtures passes.

## 5. Check

- [ ] 5.1 `bun run lint`, `bun x openspec validate round-57-leftovers --strict`, `build/hook.js` bytes in Results, `bun run build`.
