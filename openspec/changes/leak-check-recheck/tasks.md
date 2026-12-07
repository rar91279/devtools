# Tasks

TDD. `bun test`, `bun run lint` (zero warnings), `bun run build`; e2e headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical.

## 1. Recheck

- [ ] 1.1 Unit first: rounds 2, 0 call `finishLeakCheck` with no wait; rounds 2 x5 then 0 wait 1 s once (fake timer) and call six rounds; rounds 2 x10 still finish (no endless loop).
- [ ] 1.2 Implement D1 in `SidebarDebugHost.finishLeakCheck`; unit green.

## 2. Proof

- [ ] 2.1 E2E: `leak-check-devtools.spec.ts` v2 and v1 route round trips green.
- [ ] 2.2 Load run: the v1 round trip with `--repeat-each=10` and 4 workers, five times; record passes in the commit body. 50 of 50: done. Any failure: D3 fallback sentence in `docs/user-guide.md` and Antora `memory.adoc`, and record the rate.

## 3. Close

- [ ] 3.1 Sync spec `leak-check`; `openspec validate leak-check-recheck --strict`.
- [ ] 3.2 Senior Engineer review.
