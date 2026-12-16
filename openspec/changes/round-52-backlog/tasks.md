# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Runs last in round 52. Commit each finished task.

## 1. Router starts map

- [ ] 1.1 Failing unit test in `tests/router-tab.spec.ts`: 50 start/end pairs leave `starts` empty; the end row still shows its duration.
- [ ] 1.2 Design D1; 1.1 passes.

## 2. Services container tree

- [ ] 2.1 Failing rendered test for `split-pane` `fit-start`: with 3 start rows and no stored ratio the start part is the rows' height; with a stored ratio the ratio wins.
- [ ] 2.2 Design D2; 2.1 passes; e2e on the v1 fixture: with no stored ratio the container tree is no taller than its rows plus header, and more service rows are visible than before.

## 3. Evaluate

- [ ] 3.1 Failing unit tests in the inspector spec: `value * 2` with a property `value` shows "value is not defined. Did you mean this.value?"; an unknown name shows the plain error; an origin change empties the history.
- [ ] 3.2 Design D3; 3.1 passes; e2e on the v2 fixture: Evaluate `count + 1` on `counter` shows the hint.

## 4. Check

- [ ] 4.1 `openspec validate round-52-backlog --strict`.
