## Context
- Aurelia 2: `start.ts` imports `./app-${fault}.ts`, so Vite makes one small file each; the main script has 288,594 bytes.
- Aurelia 1: webpack puts the ten into `shop.chunk.js` with 11,253 bytes; `app.js` has 590,717.
- The source maps list the files by name, and `app-1` matches `?fault=1`.

## Verify first
- What one answer of the client can hold, so "cannot read it whole" is a number.
- That the page without `?fault` stays the same: its components, unused resources, problems and the lines e2e tests name. The faults must register nothing until asked.
- That the ten ideal ways still pass with their limits.

## Decisions
- Static imports into the main script on both fixtures; no chunk of their own.
- The file names say the feature (`delivery`, `voucher`), not the number; the table in `start` maps them for a developer. The source maps stay, as in a real app under development.
- No comment, name or map entry says "fault" beside the faulty line.
- Nothing is made hard on purpose beyond that: no scrambled names, no removed maps.
- The model may still search the script. That is fair, and the report says so.

## Model runs (QA only)
- The rules of `docs/team/agent-jobs-2026-12.md`: Aurelia 2, one run per job and side, 5 minutes and 30 turns each, the same prompt and model as in round 96, so the numbers compare. At most 20 runs, failed ones included.
- Only the test fixtures, an empty temporary folder, a fresh browser profile that is removed afterwards.
- No model starts without new credentials or settings: no runs, and the page says so.
- The report gives both sides, also when our tools do not help, and says that one run each proves nothing.
