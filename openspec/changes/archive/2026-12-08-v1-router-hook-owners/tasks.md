# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild the v1 fixture after changing it. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Measure on the start commit: v1 fixture, panel open, Profiler recording, 500 counter clicks, median of 7, two runs; record here.
  - Script: `C:/Users/user/AppData/Local/Temp/claude/0edd4bd9fdcc6608/015516c2-82b5-4902-87a6-ebecc272aa8f/scratchpad/r25/zz-measure-v1-profiler.spec.ts` (copied into e2e/tests only while it runs; recording through the hook's `startProfiling`, restarted for each of the 7 runs). Before (`d507bf1`): medians 4.7 and 5.3 ms.
- [x] 1.2 Failing unit first: Profiler on v1 fakes, `activate` before `bind` gives a span with no name today (D2 scenario); leak check on v1 fakes, a subscription in `activate` gives no reason today (D3 scenario). Record both failures.
  - `tests/hook-profiler.spec.ts`: the element-name and kebab-case tests failed (spans had no `name` and no `componentId`). `tests/hook-leaks.spec.ts`: the activate subscription test failed with `reasons: []`.

## 2. Hook

- [x] 2.1 Unit for D1: `wrapV1RouteViewModels` calls back with the view-model and name for a sync and a promise result, passes errors through unchanged, and `patches.restore()` restores `ensureViewModel`.
  - The helper takes the container to search (the leak check passes the app record's container, the Profiler the root controller's).
- [x] 2.2 Implement D1 in `v1.ts`; switch `profiler.ts` `wrapV1` to it (remove the private copy).
- [x] 2.3 Implement D2 (`pendingNames`, `pendingSpans`, `bind` fills `componentId`); 1.2's profiler test passes.
- [x] 2.4 Implement D3 in `leaks.ts`; 1.2's leak test passes; add the "never bound" test (weak map, nothing in `items`).
  - Also: a router hook of a view model that has already bound is attributed to its component directly (`boundIds`, a WeakMap), and something removed again before `bind` is dropped (unit test).

## 3. Fixture and e2e

- [x] 3.1 Aurelia 1 fixture: under `?leak` a `leaky-page` route that subscribes to "leaky:ping" in `activate` and never disposes; rebuild the fixture.
  - Route `leaky` (name `leaky-page`) and the nav link "Leaky page" (`.nav-leaky`) exist only with `?leak`.
- [x] 3.2 E2E: Profiler records `/users/1`, the `activate` router-hook row names `user-detail`; leak check round trip through `leaky-page` lists it with "added in activate()". Three times.
  - `leak-check-devtools` "names the Aurelia 1 route whose activate subscribed before its component existed" and the `aurelia1-devtools` User 1 Profiler test: 3 of 3 with `--repeat-each=3`.
- [x] 3.3 `profiler-devtools`, `leak-check-devtools`, `leak-check-hook` and `aurelia1-devtools` stay green.
  - 46 passed.

## 4. Close

- [x] 4.1 Measure again (as 1.1) on the last commit; record here; within run noise.
  - After (`07f9e5a`): medians 4.6 and 4.7 ms; within run noise.
- [x] 4.2 User guide and Antora pages: remove "A router hook that runs before its component is created … has no component name" and "A listener or subscription added in a router hook such as activate gives no reason"; say both work on Aurelia 1.
  - User guide (Check for leaks, Aurelia 1 differences), Antora `aurelia-1.adoc` and `memory.adoc`. No screenshot shows these lines.
- [x] 4.3 Sync specs `profiler-recording`, `leak-check`; `openspec validate v1-router-hook-owners --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings.
  - Own review of the diff (no separate reviewer run): no should-fix; one nit fixed (a needless `!self` guard before `WeakMap.get` in the profiler `hookAround`).
- [x] 4.5 `bun run build` so `dist/` is current. `dist/build/prehook.js` 3753 bytes.
