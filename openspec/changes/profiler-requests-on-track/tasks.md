# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Recording cost on the starting commit (500 counter clicks, median of 7, two runs): Profiler recording, and Profiler recording plus Performance track on; v2 and v1; record in this file.
  Baseline on 133f213 (`MEASURE=1` e2e/tests/profiler-requests-on-track.spec.ts, median of 7, two runs): Aurelia 2 recording 3.3 / 3.5 ms, recording plus track 7.5 / 7.3 ms; Aurelia 1 recording 2.8 / 2.8 ms, recording plus track 7.2 / 7.0 ms.

## 2. Body read (#97)

- [x] 2.1 Failing unit tests: "Read recorded", "Activity waits for the read", "Not recorded", "Never settles", "Restored" with `Response.prototype.json`.
- [x] 2.2 D1 and D2 in `requests.ts` and `profiler.ts`; D4 types and `profile-file.ts` (a profile with and without `read` loads).

## 3. Track mirror (#96)

- [x] 3.1 Failing unit tests: "Mirrored spans", "Setting off".
- [x] 3.2 D3 in `profiler.ts`, `performance-track.ts` and `install.ts`.

## 4. Waterfall, e2e and docs

- [x] 4.1 Failing rendered test "Read segment"; D5 in the waterfall and detail.
- [x] 4.2 E2E: Profiler "User detail in Chrome" and `performance-track-devtools` "User detail in Chrome" on v2; Aurelia 1 three times.
- [x] 4.3 User guide and Antora: request read time, the Performance track rows and "Hook, router-hook and request entries appear while the Profiler records."; docs screenshot of a request with a read segment.
- [x] 4.4 After: rerun 1.1 on the item's last commit; within run noise.
  After on d589a5b (same spec, median of 7): Aurelia 2 recording 3.5 / 3.5 ms, recording plus track 7.7 / 7.7 ms; Aurelia 1 recording 2.6 / 3.8 / 3.1 / 2.8 ms, recording plus track 7.4 / 9.7 / 7.3 / 7.6 ms (four runs, the second noisy). Within run noise: counter clicks run outside any hook or request, so they take no new path.

## 5. Close

- [x] 5.1 `openspec validate profiler-requests-on-track --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings.
  Own review of the diff: a hook span that settled after Stop was still written to the track; fixed with a test. Left as is: a read started in one recording and settling during the next writes into the old span and may add one late Requests entry.
- [x] 5.3 `bun run build` so `dist/` is current.
