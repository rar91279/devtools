# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes); `src/prehook` is not touched.

## 1. Reproduce

- [x] 1.1 Failing e2e first: Reload and profile on the Aurelia 1 fixture, Stop: today the first activity has no `app` activate row and no compile row. Record what it shows. Before: the recording held "0 activities" (e2e timed out waiting for an activity).
- [x] 1.2 Failing unit: the armed install with fakes (spec scenario "Armed install") records no root span today. Written as "profiles an Aurelia 1 app from its start when armed" in tests/hook-app-events.spec.ts; it failed before D3.

## 2. Hook

- [x] 2.1 Unit for D1: `trapV1Aurelia` calls back once with an `Aurelia`-like value, defines the own property, removes itself; ignores a value without `container`/`resources` but still defines it; does nothing when `Node.prototype` has an own `aurelia`; untrap restores the prototype. The trap is removed after the first write whatever the value (spec), so a non-Aurelia value removes it too.
- [x] 2.2 Implement D1 in `startup.ts`.
- [x] 2.3 Implement D2 in `profiler.ts` (`wrapV1App`, `wrapV1Controller`, `adoptV1App`; `wrapV1` composed from both); the existing v1 profiler tests pass unchanged. adoptV1App reads HtmlBehaviorResource from the first global element and ViewFactory from the first element with a view factory, so the root render is recorded too.
- [x] 2.4 Implement D3 in `install.ts`; 1.2 passes; "Not armed" and "Page defines aurelia" tests.

## 3. E2E

- [x] 3.1 1.1 passes: first activity "app activate" with the `app` activate row and a "template compiled" row; record the activity duration. Three times. Passed 3 of 3. The first activity is named after the start page ("home-page activate, 12 ms"), because the router composes the start page before the root binds; it holds "app activate" and the app and home-page compile rows. Spec scenario and roadmap wording adjusted.
- [x] 3.2 `profiler-devtools`, `saved-profile-devtools`, `aurelia1-devtools` and the v2 Reload and profile test stay green. reload-and-record-devtools, profiler-devtools, saved-profile-devtools and aurelia1-devtools: 42 passed.

## 4. Close

- [x] 4.1 User guide and Antora pages: remove "Reload and profile records components only once the app has started" and the compile-row limit for app start in "Aurelia 1 differences".
- [x] 4.2 Sync spec `profiler-recording`; `openspec validate v1-app-start-profile --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. Own review of the diff only; no should-fix finding.
- [x] 4.4 `bun run build` so `dist/` is current.
