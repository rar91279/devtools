# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`; compare ids or attributes, and node identity through a marker attribute.

## 1. Measure before

- [ ] 1.1 Write the M1-M3 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.
- [ ] 1.2 Pin the rc.2 `computed` decorator signature with a small unit test (a class with one dependency updates its template on change).

## 2. Computed getters

- [ ] 2.1 For each getter of D1, list its inputs here from its body; write one failing unit test per input (`createFixture`, `tasksSettled`): changing it updates the rendered list. Also one test per tab that reading the nested getters runs the list getter once (spy).
- [ ] 2.2 Implement D1 per tab (Messaging, Timeline, Store), one commit each; name any getter left plain and why.
- [ ] 2.3 Unit first (D2): framework entries filtered the same; `apps.find` not called per entry. Implement.

## 3. Property list

- [ ] 3.1 Unit first (D3): changing one of 50 properties leaves the other 49 row elements in place (a marker attribute set before the change is still there after); editing, expanding and the context menu keep working.
- [ ] 3.2 Implement D3.

## 4. Errors

- [ ] 4.1 Unit first (D4): 300 pushed errors keep 200, newest first; the Errors section order is unchanged.
- [ ] 4.2 Implement D4.

## 5. Close

- [ ] 5.1 Measure after: M1-M3 on the item's last commit; numbers here next to 1.1.
- [ ] 5.2 E2E: messaging, timeline, store, inspector and property-watch specs green; docs screenshots unchanged beyond noise; full unit suite.
- [ ] 5.3 Sync specs `component-inspector`, `component-live-state`; `openspec validate list-render-cost --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.5 `bun run build` so `dist/` is current.
