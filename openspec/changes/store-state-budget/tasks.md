# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [ ] 1.1 Write the M1-M3 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.

## 2. Hook

- [ ] 2.1 Unit first (D1): after 10 pushes every record holds `json` and no `state`; `getStoreState` and `storeRoot` return the parsed state; change counts unchanged; budget eviction still answers `not-kept`; `storeJumpTo` still works on an old record.
- [ ] 2.2 Implement D1.

## 3. Panel

- [ ] 3.1 Unit first (D2): after 500 pushes at most 50 records (plus row 0) have `state`; selecting an old row fetches once and shows its Changes; a dropped state shows `STATE_DROPPED`.
- [ ] 3.2 Implement D2; user guide (Store) and Antora page: one sentence that older actions load their state when selected.

## 4. Soak

- [ ] 4.1 D3 in `soak.spec.ts`; a one-minute soak run (`SOAK=1 SOAK_MINUTES=1`) passes.

## 5. Close

- [ ] 5.1 Measure after: M1-M3 on the item's last commit; numbers here next to 1.1.
- [ ] 5.2 E2E: `store-devtools`, `timeline-store-links-devtools`, the `?bigstate` budget e2e green; Aurelia 1 store specs three times; full unit suite.
- [ ] 5.3 Sync specs `state-store-inspection`, `store-tab`, `devtools-panel`; `openspec validate store-state-budget --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.5 `bun run build` so `dist/` is current.
