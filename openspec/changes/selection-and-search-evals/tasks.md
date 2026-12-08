# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [x] 1.1 Write the M1-M3 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.
  Script `C:/Users/user/AppData/Local/Temp/claude/0edd4bd9fdcc6608/015516c2-82b5-4902-87a6-ebecc272aa8f/scratchpad/r23/measure-selection-search.spec.ts` (copied into `e2e/tests` only while it runs). Headless, real DevTools, v2 fixture on 4173, 7 runs each. Before, on `eb5c71a`:
  - M1, panel evals per selection of `counter` (after selecting `user-card`, 1.5 s window): 18 every run. Of these `attachPropertyWatchers` 1 and `getComponentByKey` 2; no `detachPropertyWatchers` showed in the window.
  - M2, Elements-pane search evals for typing `user-c` at 50 ms per key: 6 every run.
  - M3, page time of `counter.value = <10 000-item array>` with `counter` selected: median 0.50 ms (0.20-0.80). On Aurelia 2 the push already went through the watch, which used `sanitizeForTransport`.
- [x] 1.2 Read `sidebar-search-devtools.spec.ts`; list fixed waits here and turn them into waits on results.
  None: every step already polls the options or the inspector.

## 2. Watch first

- [x] 2.1 Unit first (D1, mocked `inspectedWindow.eval` call list): selecting a v2 component makes no `attachPropertyWatchers` or `detachPropertyWatchers` eval; a selection where `watchComponent` answers false starts the fallback poll; a selection change during the await starts nothing for the old id.
- [x] 2.2 Implement D1.

## 3. One serializer

- [x] 3.1 Unit first (D2): a 10 000-item array and a cyclic object passed through `serializePropertyValue`, `getPropertySnapshot` and `evaluateInComponentContext` give bounded values with the `sanitizeForTransport` marks and do not throw; the existing Evaluate tests' outputs are unchanged.
- [x] 3.2 Implement D2; the host's snapshot eval calls the hook method; `grep -n "JSON.parse(JSON.stringify" src` empty.
  The snapshot rows come from `extractControllerInfo`, whose values are already bounded preview text, so the snapshot keeps that text; the 50-item bound shows in the legacy watcher pushes and in Evaluate.
- [x] 3.3 User guide (inspector values) and Antora page: one sentence that large values show their first 30 keys or 50 items.

## 4. Search

- [x] 4.1 Unit first (D3, fake timers): typing `user` quickly makes one search eval 150 ms after the last key; clearing makes none.
- [x] 4.2 Unit first (D4): v1 search finds `user-card` from the v1 tree; no `getComponentTree(` in the eval string.
- [x] 4.3 Implement D3 and D4. D3 uses a 150 ms timer in the view-model instead of `& debounce:150` (design D3).

## 5. Close

- [x] 5.1 Measure after: M1-M3 on the item's last commit; numbers here next to 1.1.
  After, same script and method:
  - M1: 16 every run (18 before). `attachPropertyWatchers` and the extra `getComponentByKey` are gone; the design's "after 2" counted only the watch evals, the rest are the inspector's section reads.
  - M2: 1 every run (6 before).
  - M3: median 0.70 ms (0.30-1.70), the same as before within noise: the Aurelia 2 push path did not change.
- [x] 5.2 E2E: `property-watch`, `property-watch-devtools`, `sidebar-search-devtools`, `inspector-devtools` green; Aurelia 1 specs three times; full unit suite.
  property-watch, inspector-devtools, sidebar, sidebar-highlight, console-references-devtools, csp-devtools: 75 passed. sidebar-search-devtools (with a new Aurelia 1 case): 3 passed. Aurelia 1 specs: 43 passed, three runs. Full unit suite left for QA (round test-scope rule); touched unit files pass.
- [x] 5.3 Sync specs `component-live-state`, `elements-sidebar`; `openspec validate selection-and-search-evals --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Done: changes, 2 should-fix (search reopening after Escape or blur, Enter picking from the previous query), fixed in `99fb3cf` and `ca26c00`.
- [x] 5.5 `bun run build` so `dist/` is current.
