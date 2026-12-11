# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Rebuild the v1 fixture before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times when hook code changes.

## 1. Baseline

- [ ] 1.1 Failing unit test (D5): on Aurelia 1 fakes, a plain `repeat` row added after Track updates was turned on, with no tree change, counts its later update for the owner.
- [ ] 1.2 Fixture pages first (D1, D2), then measure on the starting commit: the `tree-changed` handler time for a stress toggle with Track updates and Events on, v1 and v2 the same hour, median of 7; numbers in `design.md` Results.
- [ ] 1.3 On the starting commit: v1 tree read and Components search on `?many=1000`; recording cost idle, Track updates, Timeline (Events) and Profiler on both fixtures (RC1 method).

## 2. Fixture and specs

- [ ] 2.1 v1 fixture `?many=<n>`, `?stress`, `?soak`, `?starthook` (D1, D2); rebuild the fixture; normalize its `bun.lock` if touched.
- [ ] 2.2 Aurelia 1 cases in `tree-stress-devtools` (51 toggles leave the same count as Refresh), `tree-virtualisation-devtools` (only rows in view render on `?many=1000`), `search-cost-devtools` (seven searches stay flat), `hook-size` (tree read on `?many=1000`), `soak` (opt-in).
- [ ] 2.3 `reload-and-record-devtools`: Reload and profile on v1 `?starthook` shows the start page's router hook row.

## 3. Code by the measurement and the test

- [ ] 3.1 If 1.1 failed: the miss re-index (D5); 1.1 passes.
- [ ] 3.2 If D4's bar is met: failing unit tests first (`indexFrom` gives the same holders as a full `index` for nested elements, `if`, `repeat` and containerless elements; `collectV1` returns controllers aligned with ids), then the added-only patch (D4). Otherwise record "not built" with the numbers.
- [ ] 3.3 If hook code changed: `update-highlighting` v1, `aurelia1-hook` and `aurelia1-devtools` three times.

## 4. Docs and close

- [ ] 4.1 Guide Track updates and Antora page only if 3.1 changes what is counted; Aurelia 1 differences unchanged otherwise.
- [ ] 4.2 Re-measure 1.2 and 1.3 (interleaved A, B, A, B the same hour if hook code changed); v1 soak heap range in the background; numbers in `design.md`.
- [ ] 4.3 `openspec validate v1-at-scale --strict`; if neither 3.1 nor 3.2 builds code, drop the delta spec and say so in the proposal.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
