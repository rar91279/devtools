# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [x] 1.1 Write the M1 script (design "Measurement") in the session scratch folder; run it on the commit this item starts from; write the number and script name here.
  - Before (`3eca36f`): M1 = **1.5 ms** median of 7 (runs 1.4-1.7 ms), slowest component `app`, on the production build at `?stress&scopes`, headless, hook injected. Script `C:/Users/user/AppData/Local/Temp/claude/0edd4bd9fdcc6608/015516c2-82b5-4902-87a6-ebecc272aa8f/scratchpad/r23/measure-data-flow.spec.ts` (copy it into `e2e/tests` to run).

## 2. Hook

- [x] 2.1 Unit first (D1, D3): repeat into a child bindable; nested repeats (depth 2); `with`; `if`/`else` follows only the rendered branch; a repeat local shadowing an owner property; Map and number iterables.
- [x] 2.2 Unit first (D2): 50 identical views give one hop `in each of 50 items`; 250 views read 200 and end with `and 50 more`.
- [x] 2.3 Implement D1-D3; `DataFlowHop.depth`.
- [x] 2.4 Unit first (D4): Aurelia 1 repeat into a child. Implement.

## 3. Panel

- [x] 3.1 Unit first (D5): a depth-1 hop is indented one step, depth 2 two steps; the controller hop is plain text.
- [x] 3.2 Implement D5.
- [x] 3.3 User guide (Reactivity) and Antora `components.adoc`: Copy section; remove the Limits sentence.

## 4. Close

- [x] 4.1 Measure after: M1 on the item's last commit; number here next to 1.1.
  - After (`b9f8a4c`): M1 = **2.1 ms** median of 7 (runs 2.0-2.6 ms), slowest component still `app`; the budget is 50 ms. With `?many=1000&stress&scopes` also 2.3 ms: the large fixture repeats sit inside `if` views or iterate a getter, so no fixture chain reaches the 200-view cap; the cap is covered by the unit test (250 views).
- [x] 4.2 (e2e parts done: reactivity, reactivity-devtools and aurelia1-hook green, the budget case included; Aurelia 1 specs `--repeat-each 3` 132/132; the full unit suite is left for QA per the round's test-scope rule) E2E: on the v2 fixture `app`'s `users` Goes to shows `user-card · name` `in each of 4 items` one step in; v1 the same; `reactivity.spec.ts` budget green with `stressItems` on; Aurelia 1 specs three times; full unit suite. Done by the round 23 QA: `bun test` 2853/2853, Playwright 567 passed, 1 failed (flaky, fixed in `cb8ceb4`), 1 skipped, Aurelia 1 specs 132/132 three times, docs screenshots 18/18 noise only, `prehook.js` 3753 bytes.
- [x] 4.3 Sync specs `reactivity-inspection`, `reactivity-section`; `openspec validate data-flow-into-views --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings. Done: approved, no should-fix finding.
- [x] 4.5 `bun run build` so `dist/` is current.
