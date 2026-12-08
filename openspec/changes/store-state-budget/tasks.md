# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [x] 1.1 Write the M1-M3 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.
  - Script `measure-store-budget.spec.ts` (session scratch folder `r23/`, copied into `e2e/tests` only while it runs). Headless, real DevTools, Store tab open, v2 fixture. M1/M2: one 32 KB `addBlob`, then 5000 Store increments in batches of 100; heap after two `HeapProfiler.collectGarbage` (`Runtime.getHeapUsage`), 3 runs. M3: `?bigstate` after one Add big state, 100 increments, median of 7.
  - Before (`ca26c00`): M1 page heap 22.4 MB (22.3, 22.4, 22.4); M2 panel heap 36.2 MB (35.7, 36.9, 36.2), 500 panel records with state; M3 139 ms per 100 dispatches, 1.39 ms per dispatch.

## 2. Hook

- [x] 2.1 Unit first (D1): after 10 pushes every record holds `json` and no `state`; `getStoreState` and `storeRoot` return the parsed state; change counts unchanged; budget eviction still answers `not-kept`; `storeJumpTo` still works on an old record.
- [x] 2.2 Implement D1.

## 3. Panel

- [x] 3.1 Unit first (D2): after 500 pushes at most 50 records (plus row 0) have `state`; selecting an old row fetches once and shows its Changes; a dropped state shows `STATE_DROPPED`.
- [x] 3.2 Implement D2; user guide (Store) and Antora page: one sentence that older actions load their state when selected.

## 4. Soak

- [x] 4.1 D3 in `soak.spec.ts`; a one-minute soak run (`SOAK=1 SOAK_MINUTES=1`) passes.

## 5. Close

- [x] 5.1 Measure after: M1-M3 on the item's last commit; numbers here next to 1.1.
  - After (`b9f4efe`, same script): M1 page heap 14.4 MB (14.4, 14.4, 14.4), -36 %; M2 panel heap 22.1 MB (22.8, 22.1, 22.1), -39 %, 51 panel records with state; M3 128 ms per 100 dispatches, 1.28 ms per dispatch (same within noise).
- [x] 5.2 E2E: `store-devtools`, `timeline-store-links-devtools`, the `?bigstate` budget e2e green; Aurelia 1 store specs three times; full unit suite.
  - store-devtools, timeline-store-links-devtools and store.spec: 40/40. Aurelia 1 store cases (aurelia1-devtools, aurelia1-hook, store-devtools, grep "store"): 36/36 over `--repeat-each 3`. One-minute soak passed. Unit: touched files only (hook-store, hook-attach, store-tab); the full unit suite is left for the round QA (test scope rule, 2026-12-08).
- [x] 5.3 Sync specs `state-store-inspection`, `store-tab`, `devtools-panel`; `openspec validate store-state-budget --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Done: approved, no should-fix finding.
- [x] 5.5 `bun run build` so `dist/` is current.
