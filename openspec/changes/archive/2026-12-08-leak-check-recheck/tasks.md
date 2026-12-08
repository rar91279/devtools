# Tasks

TDD. `bun test`, `bun run lint` (zero warnings), `bun run build`; e2e headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical.

## 1. Recheck

- [x] 1.1 Unit first: rounds 2, 0 call `finishLeakCheck` with no wait; rounds 2 x5 then 0 wait 1 s once (fake timer) and call six rounds; rounds 2 x10 still finish (no endless loop).
- [x] 1.2 Implement D1 in `SidebarDebugHost.finishLeakCheck`; unit green (`9be134b`).

## 2. Proof

- [x] 2.1 E2E: `leak-check-devtools.spec.ts` v2 and v1 route round trips green (7/7); the v1 round trip on one worker, as the suite runs: 40 of 40.
- [x] 2.2 Load run: the v1 round trip with `--repeat-each=10` and 4 workers, five times: 49 of 50, so D1 does not close it. Measured further (design "Measurements"): not timing; D1 reverted (`6feb9c8`); D3 fallback sentence in `docs/user-guide.md` (Check for leaks and Known limitations) and Antora `memory.adoc` and `troubleshooting.adoc`.

## 3. Close

- [x] 3.1 Sync spec `leak-check`; `openspec validate leak-check-recheck --strict`.
- [x] 3.2 Senior Engineer review: approve; the one should-fix (Known limitations wording) fixed in ee3b2f5.
