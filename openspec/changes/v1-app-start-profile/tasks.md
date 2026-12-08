# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes); `src/prehook` is not touched.

## 1. Reproduce

- [ ] 1.1 Failing e2e first: Reload and profile on the Aurelia 1 fixture, Stop: today the first activity has no `app` activate row and no compile row. Record what it shows.
- [ ] 1.2 Failing unit: the armed install with fakes (spec scenario "Armed install") records no root span today.

## 2. Hook

- [ ] 2.1 Unit for D1: `trapV1Aurelia` calls back once with an `Aurelia`-like value, defines the own property, removes itself; ignores a value without `container`/`resources` but still defines it; does nothing when `Node.prototype` has an own `aurelia`; untrap restores the prototype.
- [ ] 2.2 Implement D1 in `startup.ts`.
- [ ] 2.3 Implement D2 in `profiler.ts` (`wrapV1App`, `wrapV1Controller`, `adoptV1App`; `wrapV1` composed from both); the existing v1 profiler tests pass unchanged.
- [ ] 2.4 Implement D3 in `install.ts`; 1.2 passes; "Not armed" and "Page defines aurelia" tests.

## 3. E2E

- [ ] 3.1 1.1 passes: first activity "app activate" with the `app` activate row and a "template compiled" row; record the activity duration. Three times.
- [ ] 3.2 `profiler-devtools`, `saved-profile-devtools`, `aurelia1-devtools` and the v2 Reload and profile test stay green.

## 4. Close

- [ ] 4.1 User guide and Antora pages: remove "Reload and profile records components only once the app has started" and the compile-row limit for app start in "Aurelia 1 differences".
- [ ] 4.2 Sync spec `profiler-recording`; `openspec validate v1-app-start-profile --strict`.
- [ ] 4.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.4 `bun run build` so `dist/` is current.
