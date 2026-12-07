# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E headless (`bun run build`, then `bun x playwright test --config=e2e/playwright.config.ts <spec>`), never `HEADED`, never ports 4180/4181. After a fixture change, rebuild that fixture (v2: `dist` and `dist-prod`) before e2e, because the servers on 4173-4175 are reused. Record the unit test count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical.

## 1. Profile request fields (nit 8)

- [x] 1.1 Unit (profile-file spec): a saved file whose request has `status: "200"`, or `timing: { connect: "x", waitingForServer: 1, download: 1 }`, or `timing: 5` returns `{ error: 'This file is not an Aurelia DevTools profile.' }`; `timing: 'hidden'`, numeric timing, and no `status`/`timing` still load.
- [x] 1.2 Implement D5.

## 2. Restore note (nit 11)

- [x] 2.1 Unit (`tests/components-tab-reload.spec.ts`): in the parent and closest-ancestor cases the announcer receives the note text once; the rendered note has no `role` attribute.
- [x] 2.2 Implement D4; `keep-selection-devtools.spec.ts` unchanged and green.

## 3. Leak check flake

- [x] 3.1 Reproduce (D1): `bun x playwright test --config=e2e/playwright.config.ts e2e/tests/leak-check-devtools.spec.ts -g "route round trip on Aurelia 1" --repeat-each=10 --workers=4`, three times, and once with CPU throttling in a local uncommitted change. Write down failures and what retains the components.
- [x] 3.2 (not applicable: cause is collection timing, and no measured change removed it; see design "Outcome D1") Fix by cause (D1 a, b or c), test first (unit for a and b, the e2e itself for c). For b, add the `leak-check` delta for "Collection by allocation" and validate `--strict`.
- [x] 3.3 After the fix the repeat run passes 10 of 10 three times; if it never reproduced, change nothing in the product and update `backlog.md` "Flaky v1 leak check under full-suite load" with the runs.

## 4. DI no-create e2e (v2)

- [x] 4.1 Fixture: `__fixtureRequestIds` (D2); rebuild `dist` and `dist-prod`.
- [x] 4.2 E2E: `di-modes` selected, Dependency injection section open, three refreshes: the `RequestId` count is unchanged and the `RequestId` dependency shows no instance.

## 5. v1 routed services e2e

- [x] 5.1 Check whether `plugin-demo` is listed in Services on `?plugins` (D3); if not, the `report-page` fallback in the v1 fixture, rebuilt.
- [x] 5.2 E2E (`aurelia1-devtools.spec.ts`): the routed component's container is listed under Root container, and Show in Services on it selects its own tree item.

## 6. Check

- [x] 6.1 Main specs synced from the deltas; `openspec validate round-19-leftovers --strict`.
- [x] 6.2 `bun test` (count = baseline + new tests), `bun run lint`, `bun run build`; `dist/build/prehook.js` byte-identical.
- [x] 6.3 Full Playwright suite once, Aurelia 1 specs three times; `e2e/docs/screenshots.spec.ts` with no image change beyond timestamp or bundle-hash noise.
- [x] 6.4 Senior Engineer review (reviewed and approved in the round 20 workflow, 2026-12-07).
