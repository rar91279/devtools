# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times. Run `tests/spacing.spec.ts` and `tests/styles.spec.ts` for the CSS.

## 1. Baseline and checks

- [ ] 1.1 Recording cost (Timeline Events, idle) on the starting commit, both fixtures; numbers in `design.md` Results.
- [ ] 1.2 Check when the stream copies a pushed row (D1) and whether a fixture handler takes 20 ms or more (else add one button with a busy handler to both fixtures); record in Findings.

## 2. Hook durations

- [ ] 2.1 Failing unit tests "Event handler duration", "Navigation duration" (v2) and the v1 navigation pair.
- [ ] 2.2 `eventWrapper` and `spanNavigation` (D1, D2); `v1-timeline.ts` for v1.

## 3. Panel filter and text

- [ ] 3.1 Failing unit tests for `parseDurationFilter` ("Token forms"), "Threshold hides short rows" including the incremental path, and the rendered duration text.
- [ ] 3.2 `parseDurationFilter`, `shows(item)` at the three sites, `durationText` (D3-D5).

## 4. E2E

- [ ] 4.1 "Aurelia 2 threshold": record, click the slow button and the counter, filter `>20`, only the slow row stays.
- [ ] 4.2 "Aurelia 1 threshold" the same, three times.

## 5. Docs and close

- [ ] 5.1 Guide Timeline ("Filter"), Antora `timeline.adoc`; the Timeline docs screenshot with a duration.
- [ ] 5.2 Re-measure 1.1; numbers here and in `design.md`.
- [ ] 5.3 `openspec validate timeline-duration-filter --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.5 `bun run build` so `dist/` is current.
