# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names and attributes. The pre-hook stays byte-identical (3753 bytes).

## 1. Aurelia 1 recording cost (a)

- [x] 1.1 Baseline: build `6eca505` and HEAD into separate scratchpad copies; paired A-B-A-B runs, six each, v1 fixture, Profiler recording and Performance track on (D1); one set on v2 as a control. Numbers and the verdict into `design.md` and here.
  Measured 2026-12-08, the same hour, HEAD (`54ae87c`, product code as `d4e7f20`) against `6eca505`, both built outside the working tree, alternated A-B per pair, each run a fresh headless Chrome with real DevTools and the panel open, Profiler recording from the panel, Performance track on (asserted on before every batch), 500 counter clicks, median of 14 batches per run (HEAD / base, ms):
  - v1: 10.1/10.3, 10.5/10.4, 11.4/10.2, 10.1/9.8, 10.1/11.0, 10.0/10.9. Median of run medians 10.1 against 10.4 (ratio 0.97), HEAD higher in 3 of 6 pairs: not real.
  - v2 control: 12.7/11.4, 11.6/11.0, 11.3/11.0, 11.4/10.9, 11.9/11.1, 11.4/11.5. Median 11.6 against 11.1 (ratio 1.05), HEAD higher in 5 of 6: under the 15% bar, not real.
  A first set without the track asserted was bimodal (about 4.5 or 10 ms per run on both builds): the panel's stored track setting raced the test's own switch. That set is discarded; the numbers above are from the corrected run. Verdict: noise, watch closed, no code change.
- [x] 1.2 If real (D2): the same run on `5846e4e^`, `133f213`, `abbe597`; a CPU profile through a page CDP session; a failing unit test for the cause; the fix; the paired run again within 15% of the base. If not real: record "noise, watch closed" and skip to 2.

## 2. Aurelia 1 with (b)

- [x] 2.1 Fixture: `with.bind="users[0]"` in the v1 `app.html` with its hint; rebuild the v1 fixture.
- [x] 2.2 E2E "Element inside a with on the v1 fixture" in `scope-chain-devtools.spec.ts`; fix a defect it shows with a failing unit test first; three times. Passed 3 of 3, no defect. Aurelia 1 keeps no controller on the app host (`body`), so the pane header reads "binding context" rather than `app`; the item and the Scope chain are as specified.

## 3. Open in Aurelia panel (c)

- [x] 3.1 E2E "Link in real DevTools" on both fixtures (D4); record which path ran. Path: headless DevTools answers `shown: true` but ignores `panel.show()` (as `aurelia1-devtools.spec.ts` notes), so the link keeps its text, the test shows the panel and checks the second `user-card` is selected there (the devtools page delivers the kept request on first show). The test records the path as an annotation and takes the switch path when Chrome does switch. Passed 3 of 3 on both fixtures.

## 4. Object-valued setter (d)

- [x] 4.1 `grep` that `contact` is free on both `user-card`s; add the pair (D5); rebuild both fixtures (`dist` and `dist-prod` for v2).
- [x] 4.2 Failing rendered unit "Disclosure and no editor"; e2e "Children one step in" on both fixtures; fix `inspector-internals.css` if it fails. Unit and e2e passed on both fixtures without a CSS change.
- [x] 4.3 Re-take only the docs screenshots that show `user-card` Computed.

## 5. Docs (e)

- [x] 5.1 The fetch-client sentence in the guide's Memory chapter and Antora `memory.adoc`.

## 6. Close

- [x] 6.1 `openspec validate round-27-leftovers --strict`.
- [x] 6.2 Senior Engineer code-quality review; fix should-fix findings. Approved, no actionable finding.
- [x] 6.3 `bun run build` so `dist/` is current.
