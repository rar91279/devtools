# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Measure on the start commit: v1 idle and v1 Timeline recording cost, 500 counter clicks, panel open, median of 7, two runs; record here. Start `7ecc4a5`: idle 4.5 / 4.2 ms, Timeline recording (all five layers, started through `configureTimeline`) 12.1 / 16.3 ms. The recording runs spread 6.6-18.3 ms within one run, so that number is noisy on this machine.
- [x] 1.2 Run every Timeline, Performance track and Aurelia 1 hook spec file; record the file list and counts. `hook-timeline` 126, `hook-performance-track` 9, `hook-v1` 6, `hook-router` 95, `hook-updates-v1` 14, `hook-profiler` 45, `timeline-tab` 88; all pass.

## 2. Move (own commit, no behaviour change)

- [x] 2.1 Create `src/hook/v1-timeline.ts` with `createV1Timeline(ctx)` (D1) and move the v1 parts; `timeline.ts` keeps the version switch. `b40277c`; the history tap moved too, since only Aurelia 1 uses it.
- [x] 2.2 1.2's files pass with identical counts and no test edited; `bun run lint` green; measure as 1.1 and record. Same counts; idle 4.0 / 4.0 ms, recording 13.5 / 14.6 ms.

## 3. Trigger

- [x] 3.1 Reproduce first (D3). The e2e log on the v1 fixture showed Back's `popstate` reaching a capture listener added after start-up only after `processing`, `success` and `complete`, in the same task, so the planned window (D2) cannot work. Units written first and seen failing: `hook-router` (Back, Forward, link, first navigation) and `hook-timeline` (Back and link rows). See design "Outcome".
- [x] 3.2 Implement the trigger from aurelia-router's `isNavigatingBack` / `isNavigatingForward` at `processing`, kept per instruction (`9559a13`). No `hashchange` listener was needed. Two existing expectations changed on purpose: the v1 redirect event now has trigger `api`, and the v1 Router track span lists the trigger and reads `navigation /users/1 (api)`.
- [x] 3.3 E2E (Aurelia 1, three times): About, User 1, then Back gives "link or code", "link or code" and "back or forward" on the "Navigated to" rows; Router History's start rows end in `api`, `api`, `popstate` (`15fda84`, 3 of 3 with `--repeat-each=3`).
- [x] 3.4 `timeline-navigation-devtools`, `timeline.spec`, `router-devtools`, `aurelia1-devtools` and `aurelia1-hook` stay green: 74 passed.

## 4. Close

- [x] 4.1 Measure again (as 1.1) on the last commit; record here; within run noise. Idle 4.4 / 4.0 ms, recording 16.3 / 14.1 ms; the trigger code is not on the click path.
- [x] 4.2 User guide and Antora pages: remove "the Event section of a navigation row has no Trigger" from "Aurelia 1 differences"; the Navigation layer row says Trigger on both versions. The difference now says the first navigation of a page load or a refresh has no Trigger.
- [x] 4.3 Sync spec `timeline-recording`; `openspec validate v1-timeline-module --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings. Own review of the diff only.
- [x] 4.5 `bun run build` so `dist/` is current.
