# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E headless (`bun run build`, then `bun x playwright test --config=e2e/playwright.config.ts <spec>`), never `HEADED`, never ports 4180/4181. No fixture changes. Record the unit test count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical.

## 1. Bookkeeping

- [x] 1.1 Tick `round-19-leftovers` task 6.4 (D3).

## 2. Unit tests open no connection

- [x] 2.1 Find the request behind the port 80 traces and the code that starts it (D2); write it down in the commit body.
- [x] 2.2 Fix at the source (or the `tests/dom.ts` settings fallback); full `bun test` three times with no `ECONNREFUSED` or `ETIMEDOUT` in the output and the same test count.

## 3. Messaging notice

- [x] 3.1 Unit (`tests/messaging-tab.spec.ts`): a `{ error: 'unsupported' }` answer shows the error state with Retry; no text "Not supported in this version" or "supports Aurelia 2" in the tab.
- [x] 3.2 Implement D4; `grep -rn "supports Aurelia 2\|unsupportedByHook" src` is empty.

## 4. Popups

- [x] 4.1 E2E (`popup.spec.ts`, `aurelia1-hook.spec.ts`): heading and text of D5 on both popups.
- [x] 4.2 Implement D5; `grep -rn "side pane\|is detected on this page" src/popups` is empty; `tests/background.spec.ts` green.
- [x] 4.3 User guide Install and Antora `index.adoc`: the popup sentence names the Aurelia panel.

## 5. Router tab test 15

- [x] 5.1 Reproduce (D1): test 15 `--repeat-each=10 --workers=4` three times, `router-tab.spec.ts` `--repeat-each=3 --workers=4` once, traces on failure. Write down failures and the step that waited.
- [x] 5.2 Fix by cause (D1 a: unit first in `tests/router-tab.spec.ts`; D1 b: the test waits for visible state). Not reproduced: no change, `backlog.md` "round-22 candidates" records the runs.
- [x] 5.3 After a fix, the step 5.1 runs pass 10 of 10 three times. (No fix: not reproduced, the step 5.1 runs passed 10 of 10 three times.)

## 6. Check

- [x] 6.1 Main specs synced from the deltas; `openspec validate round-20-leftovers --strict`.
- [x] 6.2 `bun test` (count = baseline + new tests), `bun run lint`, `bun run build`; `dist/build/prehook.js` byte-identical.
- [x] 6.3 Full Playwright suite once with no rerun; Aurelia 1 specs three times; `e2e/docs/screenshots.spec.ts` with no image change beyond timestamp or bundle-hash noise.
- [x] 6.4 Senior Engineer review (reviewed and approved in the round 21 workflow, 2026-12-07).
