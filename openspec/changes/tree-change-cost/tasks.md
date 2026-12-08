# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless (`bun run build`, then `bun x playwright test --config=e2e/playwright.config.ts <spec>`), never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size (3753) first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [ ] 1.1 Write the M1 and M2 scripts (design "Measurement") in the session scratch folder; run each on HEAD, median of 7; write both numbers and the script names here.
- [ ] 1.2 Check Store, Router, Profiler and Memory tabs for reads on `tree-changed`; any that read join D4's dirty rule (list them here).

## 2. Hook

- [ ] 2.1 Unit first (D1): `collectIds` equals `collectTree(...).ids` and `branches` on a nested, a shadow-root, a promise-branch and a late-composed tree. Implement; `collect` uses it.
- [ ] 2.2 Unit first (D1): one mutation burst on a 200-controller tree walks the controllers once (spy on `walkControllers`).
- [ ] 2.3 Read `binding-owners.ts` (D2); note here whether `index` needs `add`.
- [ ] 2.4 Unit first (D2): `timeline.onTreeChanged(added)` and `updates.onTreeChanged(added)` wrap a new binding class found only in an added controller and visit no other controller; with no list both walk everything. Implement; `install.ts` passes the added controllers.

## 3. Panel

- [ ] 3.1 Unit first (D3): `syncTabActivity` calls `onTabActive(false)` and `onTabActive(true)` on tab switch, settings open and panel hide; Services, Messaging and Plugins unchanged.
- [ ] 3.2 Unit first (D4, fake timers): three `tree-changed` events while inactive make no tree read; activation makes exactly one; the pending ticker does not run while inactive; navigation retries still run.
- [ ] 3.3 Unit first (D5): rows arriving while inactive land in `items`, leave `newCount` and the scroll unchanged; activation scrolls once.
- [ ] 3.4 E2E: with Timeline active, add 20 rows on the fixture, switch to Components: the new rows are there. Existing Components live, pending-activation and navigation-recovery specs green.

## 4. Close

- [ ] 4.1 Measure after: M1 and M2 on the item's last commit, same method; both numbers here next to 1.1.
- [ ] 4.2 Full unit suite, full Playwright suite once, Aurelia 1 specs three times; pre-hook byte-identical.
- [ ] 4.3 Sync specs `component-tree`, `component-tree-ui`, `timeline-tab-ui`; `openspec validate tree-change-cost --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
