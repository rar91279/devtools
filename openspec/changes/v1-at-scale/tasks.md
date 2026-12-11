# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Rebuild the v1 fixture before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times when hook code changes.

## 1. Baseline

- [x] 1.1 Failing unit test (D5): on Aurelia 1 fakes, a plain `repeat` row added after Track updates was turned on, with no tree change, counts its later update for the owner.
- [x] 1.2 Fixture pages first (D1, D2), then measure on the starting commit: the `tree-changed` handler time for a stress toggle with Track updates and Events on, v1 and v2 the same hour, median of 7; numbers in `design.md` Results.
- [x] 1.3 On the starting commit: v1 tree read and Components search on `?many=1000`; recording cost idle, Track updates, Timeline (Events) and Profiler on both fixtures (RC1 method).

## 2. Fixture and specs

- [x] 2.1 v1 fixture `?many=<n>`, `?stress`, `?soak`, `?starthook` (D1, D2); rebuild the fixture; normalize its `bun.lock` if touched.
- [x] 2.2 Aurelia 1 cases in `tree-stress-devtools` (51 toggles leave the same count as Refresh), `tree-virtualisation-devtools` (only rows in view render on `?many=1000`), `search-cost-devtools` (seven searches stay flat), `hook-size` (tree read on `?many=1000`), `soak` (opt-in).
- [x] 2.3 `reload-and-record-devtools`: Reload and profile on v1 `?starthook` shows the start page's router hook row.

## 3. Code by the measurement and the test

- [x] 3.1 If 1.1 failed: the miss re-index (D5); 1.1 passes.
- [x] 3.2 If D4's bar is met: failing unit tests first (`indexFrom` gives the same holders as a full `index` for nested elements, `if`, `repeat` and containerless elements; `collectV1` returns controllers aligned with ids), then the added-only patch (D4). Otherwise record "not built" with the numbers.
  - Not built: v1 2.3-2.7 ms against v2 2.4-2.7 ms (design Results).
- [x] 3.3 If hook code changed: `update-highlighting` v1, `aurelia1-hook` and `aurelia1-devtools` three times.
  - With `update-highlighting-devtools`, `--repeat-each=3`: 197 passed, 6 opt-in skipped, 1 failed: the Aurelia 2 "Console panel shown and after a reload" test once read "0 actions" (a Store announcement) in the shared live region instead of "Track updates off"; unrelated to Aurelia 1 and passed the other two runs.

## 4. Docs and close

- [x] 4.1 Guide Track updates and Antora page only if 3.1 changes what is counted; Aurelia 1 differences unchanged otherwise.
- [x] 4.2 Re-measure 1.2 and 1.3 (interleaved A, B, A, B the same hour if hook code changed); v1 soak heap range in the background; numbers in `design.md`.
  - Ran B, A, B in one hour (the starting commit as A, built by swapping in its `updates.ts`); the fixture pages were built first, so 1.2 and 1.3 are the A run. Track updates alone is not timed by the RC1 scripts; D4 runs with it on.
- [x] 4.3 `openspec validate v1-at-scale --strict`; if neither 3.1 nor 3.2 builds code, drop the delta spec and say so in the proposal.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [x] 4.5 `bun run build` so `dist/` is current.
