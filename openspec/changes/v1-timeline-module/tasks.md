# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Baseline

- [ ] 1.1 Measure on the start commit: v1 idle and v1 Timeline recording cost, 500 counter clicks, panel open, median of 7, two runs; record here.
- [ ] 1.2 Run every Timeline, Performance track and Aurelia 1 hook spec file; record the file list and counts.

## 2. Move (own commit, no behaviour change)

- [ ] 2.1 Create `src/hook/v1-timeline.ts` with `createV1Timeline(ctx)` (D1) and move the v1 parts; `timeline.ts` keeps the version switch.
- [ ] 2.2 1.2's files pass with identical counts and no test edited; `bun run lint` green; measure as 1.1 and record.

## 3. Trigger

- [ ] 3.1 Reproduce first (D3): failing units for "Back" (both orders) and "Link"; an e2e on the v1 fixture logs whether Back's `popstate` reaches the hook before or after `processing`; record.
- [ ] 3.2 Implement D2 (`onHistory`, `hashchange` beside `popstate`, `v1NavigationEvent` trigger argument).
- [ ] 3.3 E2E (Aurelia 1, three times): link click then Back gives Trigger "link or code" and "back or forward" on the two "Navigated to" rows; Router History shows the same.
- [ ] 3.4 `timeline-navigation-devtools`, `timeline.spec`, `router-devtools`, `aurelia1-devtools` and `aurelia1-hook` stay green.

## 4. Close

- [ ] 4.1 Measure again (as 1.1) on the last commit; record here; within run noise.
- [ ] 4.2 User guide and Antora pages: remove "the Event section of a navigation row has no Trigger" from "Aurelia 1 differences"; the Navigation layer row says Trigger on both versions.
- [ ] 4.3 Sync spec `timeline-recording`; `openspec validate v1-timeline-module --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
