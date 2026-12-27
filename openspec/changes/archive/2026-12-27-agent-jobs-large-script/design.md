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

## Results
Verify first:
- **What one answer holds.** chrome-devtools-mcp 1.17.0 cuts a response body at 10,000 characters (`BODY_CONTEXT_SIZE_LIMIT`). `evaluate_script` cuts nothing, so the model's own program sets the limit there.
- **Without `?fault`.** Aurelia 1 only bundles the modules; none runs before `loadModule`. On Aurelia 2 the classes are defined and nothing is registered. Both pages open without an error. That `aurelia_issues` stays empty is left to the e2e test.
- **The ten faults.** All 20 shops were opened and clicked in headless Chrome with a fresh profile, without the extension: each shows its fault. The ideal ways with their limits are QA's.

| Main script | Before | Now |
|---|---|---|
| Aurelia 2 `dist` | 288,594 | 300,513 |
| Aurelia 1 `app.js` | 590,717 | 600,368 bytes |

Decided while building:
- Every class with a decorator needs a name of its own on Aurelia 2: Rollup renames a second `App` to an expression, where esbuild allows no decorator. So the roots are `DeliveryApp`, `VoucherApp` and so on, exported as `App`; the component is still `app`.
- The links and the guard's redirect kept `?fault=6` in the text, on the faulty line itself. They take `location.search` now, so the word is in `main` and `start` only, and a reload still opens the shop.
- The check of the built scripts is an e2e test without a browser, not a unit test: only the e2e run is certain to have built fixtures. A unit test checks the sources.

No product code changed: hook.js 259,976, hook-plugins.js 19,027, hook-agents.js 29,980, prehook.js 3,714.
