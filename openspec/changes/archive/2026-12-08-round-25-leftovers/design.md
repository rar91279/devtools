# Design

## Context

HEAD `b44a013` (names binding, lines not).

- `tree.ts` `createTreeObserver` re-collects 100 ms after a DOM mutation (`onMutation`, `recollect`) and emits `tree-changed` with the id diff. `collect` uses Aurelia 2 roots first and falls back to `getV1Roots()`; `collectV1` walks `v1Views` and calls `sync(hosts)` so the MutationObserver watches the hosts it saw.
- `install.ts` passes `getV1Roots: () => v1Roots(appRecords())`; Aurelia 1 records appear on `aurelia-composed` (or from the pre-hook's early capture).
- `components-tab.ts` reads the full tree on open and applies `tree-changed` diffs; since round 23 it reads once more when an error or a pending activation names an id without a row.
- Round 23 (`round-23-leftovers` D1) could not reproduce the Aurelia 2 `broken-widget` miss and shipped the panel-side refresh; `failed-activation-row-devtools.spec.ts` prints `getComponentTreeV2()` and the tree-changed count for a miss.

## Decisions

**D1 Reproduce, then fix the cause.** Task 1.1 writes `e2e/tests/v1-row-flake-devtools.spec.ts` (opt-in like the soak: `ROW_LOOP=1`): 25 fresh Aurelia 1 panels opened on `#/about` (wait for the `message-log` row), 25 opened on the home page followed by the `about` router link (wait for `message-log`), 25 runs of the two failing tests' openings (the `counter` row after the panel opens). A miss is a row absent 3 s after the tree first shows. For each miss the test prints: the hook's `getComponentTree()` (does the hook have the id?), whether `getV1Roots()` was non-empty at the panel's first tree read, and the `tree-changed` events after it. If 75 show none, 50 more under 4x CPU throttling (`Emulation.setCPUThrottlingRate` through the test's CDP session on the page, not the extension). Candidate causes, in the order to check:
(a) the panel's first tree read answers before the Aurelia 1 app record exists (empty tree), and the observer has no host to observe yet, so no mutation ever re-collects; fix: the hook calls the tree observer's `refresh()` when an Aurelia 1 app is adopted (the `aurelia-composed` handler), as Aurelia 2 apps that compose after activation already do;
(b) a router-composed Aurelia 1 view adds its DOM before its controllers are bound or attached, so the 100 ms `recollect` runs while the new controller is not yet reachable through `v1Views`, and no later mutation comes; fix: `recollect` schedules one more collect when the previous one found a view slot whose children changed but no new id (bounded to one retry);
(c) the hook has the id but the panel drops the diff (for example a diff that arrives before the panel's first read answered); fix in `components-tab.ts`: a diff that arrives during the first read is applied after it.
The design records which held, with the before count, before the fix is written.

**D1 fallback.** If no miss shows in 125 panels: no product change; task 3 adds the diagnostics below and the row stays in the backlog watch with the counts.

**D2 Row-wait diagnostics.** The shared e2e helper that waits for a component row (`e2e/helpers`) prints, when the wait times out, the hook's `getComponentTree()` ids and names, the app records' versions and the panel's tree-changed count, then fails as before. Test code only.

## Result (task 1.1, 2026-12-08, starting commit d8e55f8)

Not reproduced: 0 missing rows in 126 fresh Aurelia 1 panels. Plain CPU: 25 opened on `/about` (the fixture uses pushState, not `#/about`), 25 with the about link clicked as soon as the panel app ran, 25 opened after the link (`counter` and `message-log`). At 4x CPU throttling: 17 of each case (51). None of (a)-(c) could be confirmed, so D1 fallback applies: no product change. (a) is already covered in code: `install.ts` runs `treeObserver.refresh` on `aurelia-composed` as well as `au-started`. D2 shipped as `e2e/helpers/row-wait.ts`; it reads the hook through the panel's own `chrome.devtools.inspectedWindow.eval`, so every `openPanel` in `aurelia1-devtools` and `selectComponent` in `open-in-editor-devtools` use it without a Playwright page.

## Measurement

Not a recording path. Before and after counts of missing rows in the D1 loop.

## Risks

- The cause may not reproduce; then D1 fallback and D2 only.
- Fix (b) adds one collect after a navigation; it is bounded to one retry per mutation burst.
