# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Recording cost on the starting commit (500 counter clicks, median of 7, two runs): Profiler recording, and Profiler recording plus Performance track on; v2 and v1; record in this file.
  Baseline on 133f213 (`MEASURE=1` e2e/tests/profiler-requests-on-track.spec.ts, median of 7, two runs): Aurelia 2 recording 3.3 / 3.5 ms, recording plus track 7.5 / 7.3 ms; Aurelia 1 recording 2.8 / 2.8 ms, recording plus track 7.2 / 7.0 ms.

## 2. Body read (#97)

- [ ] 2.1 Failing unit tests: "Read recorded", "Activity waits for the read", "Not recorded", "Never settles", "Restored" with `Response.prototype.json`.
- [ ] 2.2 D1 and D2 in `requests.ts` and `profiler.ts`; D4 types and `profile-file.ts` (a profile with and without `read` loads).

## 3. Track mirror (#96)

- [ ] 3.1 Failing unit tests: "Mirrored spans", "Setting off".
- [ ] 3.2 D3 in `profiler.ts`, `performance-track.ts` and `install.ts`.

## 4. Waterfall, e2e and docs

- [ ] 4.1 Failing rendered test "Read segment"; D5 in the waterfall and detail.
- [ ] 4.2 E2E: Profiler "User detail in Chrome" and `performance-track-devtools` "User detail in Chrome" on v2; Aurelia 1 three times.
- [ ] 4.3 User guide and Antora: request read time, the Performance track rows and "Hook, router-hook and request entries appear while the Profiler records."; docs screenshot of a request with a read segment.
- [ ] 4.4 After: rerun 1.1 on the item's last commit; within run noise.

## 5. Close

- [ ] 5.1 `openspec validate profiler-requests-on-track --strict`.
- [ ] 5.2 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.3 `bun run build` so `dist/` is current.
