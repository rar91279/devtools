# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times. 137 passed, 2 skipped (measure-only) over 16 spec files; Aurelia 1 specs 52 of 52 three times; Reload and record 6 of 6 three times.

## 1. Baseline

- [x] 1.1 On the starting commit, both fixtures: `hook.js` bytes, install time, page heap after install, recording cost (RC1 method), Reload and profile start-to-first-row (Measurement in `design.md`); numbers here. 465 104 bytes; install 21.0 / 21.2 ms (v2 / v1); heap 5.35 / 4.78 MB; full table in `design.md` Results.
- [x] 1.2 Grep `tests/` and `e2e/tests` for asserts on hook-own names (D2); list them in `design.md`. None found.

## 2. Build

- [x] 2.1 Failing size check "Size and install" (D3) with the bar set below the unminified size.
- [x] 2.2 `vite.config.mjs` mode `hook` (D1); `bun run build`; set the bar to the minified size plus 10%; the check passes; `bun run start` output stays readable. Bar 270 000 bytes; the helpers-above-the-IIFE leak is fixed by `wrapHook` and asserted.

## 3. E2E

- [x] 3.1 "Hook behaviour unchanged": `aurelia1-hook`, the v2 hook specs, Reload and profile on both fixtures, the leak check, Open in Sources for a hook-recorded stack; Aurelia 1 specs three times.

## 4. Docs and close

- [x] 4.1 Re-measure 1.1; numbers here and in `design.md`. 245 387 bytes (-47%); install 22.6 / 22.7 ms (+1.6 ms, from `keepNames`); heap 5.02 / 4.46 MB (-0.33 MB); recording cost and Reload and profile within noise.
- [x] 4.2 `architecture.md` §3.2 build line (D4).
- [x] 4.3 `openspec validate hook-minify --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings. Approved, no actionable finding (roadmap round 30 status).
- [x] 4.5 `bun run build` so `dist/` is current.
