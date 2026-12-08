# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild changed fixtures (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 D5 fixtures, then measure on the starting commit: the Messaging snapshot read on the v2 fixture with `?stress` (median of 7) and the recording cost with the Messaging log recording (500 counter clicks, median of 7); record in this file. Before (on cebf185 with the D5 fixtures, Chromium headless): snapshot read median 0.10 ms [0.5, 0.1, 0.1, 0, 0.1, 0, 0]; 500 recorded counter clicks median 4.0 ms [8.1, 4.8, 3.8, 4, 4.4, 3.8, 3.5]. Run with `MEASURE=1` on e2e/tests/child-event-aggregators.spec.ts.

## 2. Hook

- [x] 2.1 Failing unit tests for "Child event aggregators" (all four scenarios, Aurelia 1 included) and a test per listener action (list, listeners, Log to console, source) with `containerId` before the key changes.
- [x] 2.2 D1 and D2 in `messaging.ts`, `services.ts` reuse, `v1.ts` export, shared types.
- [x] 2.3 Failing unit tests for "Child aggregator messages in the log"; D3 in `message-log.ts`.
- [x] 2.4 Failing unit test "Publish on a child aggregator"; D4 hook side.

## 3. Panel

- [x] 3.1 Failing rendered tests: child aggregator groups and their row actions; the "on <owner>" log text; "Select order" and no select without children.
- [x] 3.2 D2 and D4 in `messaging-tab.ts|html` and the debug host call.

## 4. E2E and docs

- [x] 4.1 E2E "Service scope in Chrome" and "Publish on the child in Chrome" on v2; Aurelia 1 three times.
- [x] 4.2 User guide and Antora Messaging pages: child aggregators, "Publish on", unregistered aggregators; docs screenshot of Subscribers with a child aggregator.
- [x] 4.3 After: rerun 1.1 on the item's last commit; the walk under 50 ms, the recording cost within run noise. After (on the item's last code commit, two runs): snapshot read median 1.0 ms and 1.4 ms (the container walk over the ?stress tree, well under 50 ms); 500 recorded counter clicks median 3.8 ms both runs (before 4.0 ms), within run noise.

## 5. Close

- [x] 5.1 `openspec validate child-event-aggregators --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings. Own review of the diff, not a separate reviewer; one finding fixed (a chosen child aggregator that a refresh dropped fell back to the root on Publish).
- [x] 5.3 `bun run build` so `dist/` is current.
