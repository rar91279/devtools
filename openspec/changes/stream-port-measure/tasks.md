# Tasks

TDD: the baseline measurement first; if built, a failing unit test first in each group. Run touched spec files with `bun test <files>` and `bun run lint` (zero warnings). E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes); `manifest.json` unchanged.

## 1. Measurement harness

- [x] 1.1 Opt-in `STREAM_MEASURE=1` e2e with two DevTools windows (D1); it fails until both panels and the pane report counts.

## 2. Measure and decide

- [x] 2.1 Median of 3 runs per fixture on the starting commit: B's deliveries per minute, B's panel and pane CPU ms per minute, the service worker's CPU ms per minute; numbers under `design.md` Results.
- [x] 2.2 Decide against the bar (D2) and record the decision. Below the bar: update the backlog #151 row with the numbers (no closing), skip to 4.

## 3. Build (only past the bar)

Not built: measured below the bar (design.md Results). Each is ticked as not built.

- [x] 3.1 Remove `skip_specs`; add `hook-event-stream` MODIFIED deltas (proposal); `openspec validate stream-port-measure --strict`. Not built: measured below the bar (design.md Results, task 2.2).
- [x] 3.2 Baseline recording cost idle, Timeline and Track updates on both fixtures (RC1 method) on the starting commit. Not built: measured below the bar (design.md Results, task 2.2).
- [x] 3.3 Failing unit tests: the service worker forwards a batch only to the sender tab's port and drops it with no port; the devtools page delivers to both windows and still handles `inspect-request`; `onHookBatch` filters frames from the message. Not built: measured below the bar (design.md Results, task 2.2).
- [x] 3.4 Check that a service worker restart re-registers the tab's port on reconnect (unit or e2e). Not built: measured below the bar (design.md Results, task 2.2).
- [x] 3.5 Build D3. Not built: measured below the bar (design.md Results, task 2.2).
- [x] 3.6 e2e: the stream-dependent set once (Timeline, Track updates, Profiler, Messaging, Store, picker, `inspectAurelia`) on both fixtures, v1 three times; 2.1 again with B's deliveries at 0. Not built: measured below the bar (design.md Results, task 2.2).
- [x] 3.7 Re-measure 3.2 as interleaved A, B pairs; a 10-minute soak's panel heap within run noise. Not built: measured below the bar (design.md Results, task 2.2).

## 4. Close

- [x] 4.1 Guide and architecture doc only if built (the transport sentence). Not built: no change.
- [x] 4.2 `openspec validate stream-port-measure --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. Ran in round 34; the actionable finding (the service worker figure missed its native time) fixed in `0fd6128c`; ticked at the archive.
- [x] 4.4 `bun run build` so `dist/` is current.
