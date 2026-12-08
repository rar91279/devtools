# Tasks

Test-only item. E2E headless, never `HEADED`, never ports 4180/4181; rebuild the v2 fixture (`dist` and `dist-prod`) after its change. Record the unit test count and `dist/build/prehook.js` size first; both stay unchanged.

## 1. Fixture

- [x] 1.1 v2 fixture `?soak` ticker (D1); rebuild; the default suite and docs screenshots unchanged.

## 2. Spec

- [x] 2.1 Write `e2e/tests/soak.spec.ts` (D2) with `SOAK_MINUTES=1` first; make a deliberate cap breach (local, uncommitted: a lower expected cap) fail with the buffer's name.
- [x] 2.2 Add the `e2e:soak` script (D3).
- [x] 2.3 Run `SOAK=1 SOAK_MINUTES=10` once on the default build; record the readings (sizes, heap) in the commit body.

## 3. Check

- [x] 3.1 Sync main specs; `openspec validate soak-check --strict`.
- [x] 3.2 Full Playwright suite once: the soak spec shows as skipped.
- [x] 3.3 `backlog.md`: round-21 candidate 1 marked done; a breach found by the run goes to "round-22 candidates" or the leftovers slot.
- [x] 3.4 Senior Engineer review (reviewed and approved in the round 21 workflow, 2026-12-07).
