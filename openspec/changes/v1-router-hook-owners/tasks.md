# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild the v1 fixture after changing it. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Baseline

- [ ] 1.1 Measure on the start commit: v1 fixture, panel open, Profiler recording, 500 counter clicks, median of 7, two runs; record here.
- [ ] 1.2 Failing unit first: Profiler on v1 fakes, `activate` before `bind` gives a span with no name today (D2 scenario); leak check on v1 fakes, a subscription in `activate` gives no reason today (D3 scenario). Record both failures.

## 2. Hook

- [ ] 2.1 Unit for D1: `wrapV1RouteViewModels` calls back with the view-model and name for a sync and a promise result, passes errors through unchanged, and `patches.restore()` restores `ensureViewModel`.
- [ ] 2.2 Implement D1 in `v1.ts`; switch `profiler.ts` `wrapV1` to it (remove the private copy).
- [ ] 2.3 Implement D2 (`pendingNames`, `pendingSpans`, `bind` fills `componentId`); 1.2's profiler test passes.
- [ ] 2.4 Implement D3 in `leaks.ts`; 1.2's leak test passes; add the "never bound" test (weak map, nothing in `items`).

## 3. Fixture and e2e

- [ ] 3.1 Aurelia 1 fixture: under `?leak` a `leaky-page` route that subscribes to "leaky:ping" in `activate` and never disposes; rebuild the fixture.
- [ ] 3.2 E2E: Profiler records `/users/1`, the `activate` router-hook row names `user-detail`; leak check round trip through `leaky-page` lists it with "added in activate()". Three times.
- [ ] 3.3 `profiler-devtools`, `leak-check-devtools`, `leak-check-hook` and `aurelia1-devtools` stay green.

## 4. Close

- [ ] 4.1 Measure again (as 1.1) on the last commit; record here; within run noise.
- [ ] 4.2 User guide and Antora pages: remove "A router hook that runs before its component is created … has no component name" and "A listener or subscription added in a router hook such as activate gives no reason"; say both work on Aurelia 1.
- [ ] 4.3 Sync specs `profiler-recording`, `leak-check`; `openspec validate v1-router-hook-owners --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
