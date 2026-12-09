# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names and attributes. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Recording-cost run with the Profiler recording (500 counter clicks, median of 7, two runs) on the starting commit, both fixtures.

## 2. Hook

- [x] 2.1 Failing unit tests: "Overlapping frames attach longest first", "Frame outside every activity", "Cap", a frame with no scripts kept without a script.
- [x] 2.2 D1, D2 in `interactions.ts`, `profiler.ts`, `types.ts`.

## 3. Panel

- [x] 3.1 Failing tests: "Saved profile with frames" (`profile-file.ts`), "No script attribution" (rendered).
- [x] 3.2 D3, D4 in `profile-file.ts` and `profiler-tab.ts|html`.

## 4. Fixture, e2e and docs

- [x] 4.1 D5 `?slowscript` on the v1 fixture; rebuild it.
- [x] 4.2 E2E "Slow script in real DevTools" on v2 once and v1 three times (skips with a reason without `long-animation-frame`).
- [x] 4.3 Guide Profiler and Antora `profiler.adoc`; the recording-cost run after, into `design.md`.

## 5. Close

- [x] 5.1 `openspec validate profiler-long-frames --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings. Approved, no actionable finding.
- [x] 5.3 `bun run build` so `dist/` is current.
