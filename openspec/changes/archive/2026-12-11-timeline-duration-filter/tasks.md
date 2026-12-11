# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times. Run `tests/spacing.spec.ts` and `tests/styles.spec.ts` for the CSS.

## 1. Baseline and checks

- [x] 1.1 Recording cost (Timeline Events, idle) on the starting commit, both fixtures; numbers in `design.md` Results.
- [x] 1.2 Check when the stream copies a pushed row (D1) and whether a fixture handler takes 20 ms or more (else add one button with a busy handler to both fixtures); record in Findings.

## 2. Hook durations

- [x] 2.1 Failing unit tests "Event handler duration", "Navigation duration" (v2) and the v1 navigation pair.
- [x] 2.2 `eventWrapper` and `spanNavigation` (D1, D2); `v1-timeline.ts` for v1.

## 3. Panel filter and text

- [x] 3.1 Failing unit tests for `parseDurationFilter` ("Token forms"), "Threshold hides short rows" including the incremental path, and the rendered duration text.
- [x] 3.2 `parseDurationFilter`, `shows(item)` at the three sites, `durationText` (D3-D5).

## 4. E2E

- [x] 4.1 "Aurelia 2 threshold": record, click the slow button and the counter, filter `>20`, only the slow row stays.
- [x] 4.2 "Aurelia 1 threshold" the same, three times.

## 5. Docs and close

- [x] 5.1 Guide Timeline ("Filter"), Antora `timeline.adoc`; the Timeline docs screenshot with a duration.
- [x] 5.2 Re-measure 1.1; numbers here and in `design.md`.
- [x] 5.3 `openspec validate timeline-duration-filter --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.5 `bun run build` so `dist/` is current.

Notes: 1.1 and 5.2 ran as one interleaved base/after run the same hour (base build of `3a37b6ef`); numbers in design.md Results. 4.2 ran three times (3 of 3), and the Aurelia 1 specs (aurelia1-devtools, aurelia1-hook) three times: 156 of 156. 5.4 was done by the developer (no reviewer agent in the session): no must-fix finding.
