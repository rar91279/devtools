# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [ ] 1.1 Write the M1-M3 script (design "Measurement") in the session scratch folder; run it on the commit this item starts from; write the numbers and the script name here.

## 2. Rows on demand

- [ ] 2.1 Unit first (D1): a 50 000-item array state builds only the top-level rows and its first-level groups; an object with 1000 nested objects builds 1000 closed rows and no grandchildren; `canExpand` is right for empty and non-empty arrays and objects.
- [ ] 2.2 Implement D1 in `store-format.ts`; remove the `shortcut:` comment.
- [ ] 2.3 Unit first (D2): opening a closed row calls `expand-row` once and shows its children; opening it again does not call it; a row with a `debugId` still asks the host; expanded paths survive a new action.
- [ ] 2.4 Implement D2 (`property-list` `expand-row` bindable, Store tab `buildChildren`).

## 3. Find and size

- [ ] 3.1 Unit first (D3): the existing find tests on the state value give the same rows, counts and cap; a hit's children are closed and built on open.
- [ ] 3.2 Implement D3.
- [ ] 3.3 Unit first (D4): the summed total equals `JSON.stringify(state).length` on the existing size cases; reselecting a record does not stringify again.
- [ ] 3.4 Implement D4.

## 4. Close

- [ ] 4.1 Measure after: M1-M3 on the item's last commit; numbers here next to 1.1.
- [ ] 4.2 E2E: `store-devtools`, `timeline-store-links-devtools`, the `?bigstate` budget e2e green; Aurelia 1 Store specs three times.
- [ ] 4.3 Sync spec `store-tab`; `openspec validate store-lazy-state-rows --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
