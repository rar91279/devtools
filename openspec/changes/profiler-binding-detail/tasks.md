# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times.

## 1. Baseline

- [ ] 1.1 Recording cost with the Profiler recording and Stop time on a 500-click activity, both fixtures, on the starting commit; numbers in `design.md` Results.
- [ ] 1.2 Check that every v1 binding kind of the v1 fixture gives expression text at Stop; record in Findings.

## 2. Hook stats

- [ ] 2.1 Failing unit tests "Top ten bindings", "Aurelia 1 expression" and "Old profile".
- [ ] 2.2 `updateSpans` bindings, the `unparse` dep, `WaterfallSpan` fields, `profile.ts` (D1, D2).

## 3. Panel

- [ ] 3.1 Failing unit tests for the detail lines and "Dot title per tab".
- [ ] 3.2 Detail lines (D3); `setRecording`, `recordingTitle`, `tab-bar.html` (D4).

## 4. E2E

- [ ] 4.1 "Counter bindings" on the v2 fixture and the Profiler tab dot while recording.
- [ ] 4.2 The same on the v1 fixture, three times.

## 5. Docs and close

- [ ] 5.1 Guide Profiler ("Updates"), Antora `profiler.adoc`; the Profiler docs screenshot with binding lines and the dot.
- [ ] 5.2 Re-measure 1.1; numbers here and in `design.md`.
- [ ] 5.3 `openspec validate profiler-binding-detail --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.5 `bun run build` so `dist/` is current.
