# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild changed fixtures (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Recording cost with the Profiler recording on the starting commit (500 counter clicks, median of 7, two runs, v2 and v1); record in this file.
  Baseline on 8820e0f (`MEASURE=1` e2e/tests/profiler-own-update-time.spec.ts, median of 7): Aurelia 2 3.6 ms and 3.4 ms, Aurelia 1 2.8 ms and 2.7 ms (two runs).

## 2. Recording

- [x] 2.1 Failing unit tests: "Own updates in binding", "Child updates stay with the child" (v2 and a v1-style update path).
- [x] 2.2 D1 and D2 in `profiler.ts`.

## 3. Accounting and file

- [x] 3.1 Failing unit tests: "Counted once", "Old profile", "Saved profile field".
- [x] 3.2 D3 and D4 in `shared/profile.ts`, `profile-compare.ts`, `profile-file.ts`; D5 detail line in `profiler-tab.ts`.

## 4. Fixture, e2e and docs

- [x] 4.1 D6 fixture flag on both fixtures; e2e "Hook update in Chrome" on v2, Aurelia 1 three times.
  `?profile` shows `profile-card` (1000 rows set in `binding` / `bind`). e2e/tests/profiler-own-update-time.spec.ts (hook, both fixtures) and profiler-devtools.spec.ts (real DevTools, both fixtures); Aurelia 1 passed 6 of 6 with `--repeat-each 3`.
- [x] 4.2 User guide and Antora Profiler pages: remove the double-count limit, add "updates inside" and the note on profiles saved earlier.
- [x] 4.3 After: rerun 1.1 on the item's last commit; within run noise.
  After (median of 7, two runs): Aurelia 2 3.7 ms and 3.4 ms, Aurelia 1 3.1 ms and 3.0 ms; within run noise of the baseline (3.6/3.4 and 2.8/2.7). Counter clicks run outside any span, so this path adds only the empty-stack check.

## 5. Close

- [x] 5.1 `openspec validate profiler-own-update-time --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.3 `bun run build` so `dist/` is current.
