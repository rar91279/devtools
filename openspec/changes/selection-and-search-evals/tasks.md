# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [ ] 1.1 Write the M1-M3 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.
- [ ] 1.2 Read `sidebar-search-devtools.spec.ts`; list fixed waits here and turn them into waits on results.

## 2. Watch first

- [ ] 2.1 Unit first (D1, mocked `inspectedWindow.eval` call list): selecting a v2 component makes no `attachPropertyWatchers` or `detachPropertyWatchers` eval; a selection where `watchComponent` answers false starts the fallback poll; a selection change during the await starts nothing for the old id.
- [ ] 2.2 Implement D1.

## 3. One serializer

- [ ] 3.1 Unit first (D2): a 10 000-item array and a cyclic object passed through `serializePropertyValue`, `getPropertySnapshot` and `evaluateInComponentContext` give bounded values with the `sanitizeForTransport` marks and do not throw; the existing Evaluate tests' outputs are unchanged.
- [ ] 3.2 Implement D2; the host's snapshot eval calls the hook method; `grep -n "JSON.parse(JSON.stringify" src` empty.
- [ ] 3.3 User guide (inspector values) and Antora page: one sentence that large values show their first 30 keys or 50 items.

## 4. Search

- [ ] 4.1 Unit first (D3, fake timers): typing `user` quickly makes one search eval 150 ms after the last key; clearing makes none.
- [ ] 4.2 Unit first (D4): v1 search finds `user-card` from the v1 tree; no `getComponentTree(` in the eval string.
- [ ] 4.3 Implement D3 and D4.

## 5. Close

- [ ] 5.1 Measure after: M1-M3 on the item's last commit; numbers here next to 1.1.
- [ ] 5.2 E2E: `property-watch`, `property-watch-devtools`, `sidebar-search-devtools`, `inspector-devtools` green; Aurelia 1 specs three times; full unit suite.
- [ ] 5.3 Sync specs `component-live-state`, `elements-sidebar`; `openspec validate selection-and-search-evals --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.5 `bun run build` so `dist/` is current.
