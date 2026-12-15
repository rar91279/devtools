## Context

Flake 1, `e2e/tests/aurelia1-devtools.spec.ts` (about line 1181), v1 fixture on 4175: the test opens the panel, calls `applySetting('recordOrigins', true)` on the panel view-model (which writes the pref, calls the hook's `setOriginCapture(true)` and announces), then shows the Store tab and polls `#panel-store .store-label` for `['@init']` for 10 s. In the failing run the list stayed empty. The other v1 Store test (about line 455) does the same poll without turning Record origins on first and has not failed. `setOriginCapture` in `src/hook/origins.ts` only flips a flag; `@init` is pushed when the store connection is found (`src/hook/store.ts`, about line 213). The extension's localStorage pref `au-devtools.recordOrigins` stays on in the profile for later tests of the same context.

Flake 2, `e2e/tests/force-branches-devtools.spec.ts` (line 57), v2 `?branches` on 4173: selects the `promise` controller through `componentsTab.selectComponent`, waits for `.force-line`, presses Rejected, then expects the pending and resolved chips gone and `Rejected:true`. In round 45 port 4173 was the user's dev server, so this ran against the unbundled dev build (slower module loading, HMR client), which the suite never targets. Which assertion failed was not recorded.

## Decisions

### D1 Reproduce before changing anything

Run each test alone 30 times (`--repeat-each 30`, headless, `trace: 'retain-on-failure'`) on the isolated servers of `e2e-server-isolation`. On a failure, print the diagnostic line (proposal) and keep the trace. Record runs and failures in Results. For flake 2 also run 30 times against a dev build on a scratch port (not 4173) to test the dev-server explanation.

### D2 Fix where the cause is

A product cause gets a failing unit test first (store tab or force line), then the fix, then the e2e loop again (30/30). A test race gets the wait on the state the user sees (the force line bound to the selected id, the Store tab loaded) instead of a longer timeout. No retries.

### D3 No reproduction

0 failures in 30 runs on the isolated servers: no code change; Results state the numbers, the round 45 dev-server overlap for flake 2, and the watch stays for the round 46 QA full suite. Flake 1 additionally runs 30 times inside the whole `aurelia1-devtools` file order (the earlier tests leave prefs and state), since it may need that order.

## Risks / Trade-offs

- 30 runs give about a 94% chance to see a 1-in-11 flake; a rarer one can hide. The QA full suite stays the second check.
- The investigation may show the cause in shared code (store connection discovery, panel selection); the fix then follows the root cause, with every caller grepped.

## Results

Developer, 2026-12-15, headless, isolated servers (4192 preview, 4175 v1; the user's 4173 dev server untouched):

- Flake 1, Aurelia 1 Store list empty: not reproduced. Alone 30/30 passed; with its Store, Messaging and Performance track neighbours in file order 210/210 (7 tests x 30). The whole file x 30 (about 2 h) was not run: every test launches its own Chrome profile, so earlier tests leave no prefs behind, only the shared 4175 server. Per D3 no product change; the test now prints the hook's `getStoreSnapshot()` and the Store tab state (`STORE-FLAKE ...`) when the poll gives up. Stays a watch for the round 46 QA full suite.
- Flake 2, Aurelia 2 promise forced Rejected: reproduced on the 4192 preview build, 2/30, then 1/30, 1/30 and 5/30 in diagnostic runs. Cause, a test race: `showPanel` returns once the panel target exists, and `select()` called `componentsTab.selectComponent` before `panel-app` had mounted; the eval threw, the CDP helper returns undefined on an exception, so the selection was lost (diagnostic: `selectedKey` null, no pending selection, the id known to the tree, the select eval returned undefined instead of true). Not a product bug: a user cannot click a row before the panel shows. Fix: `select()` waits until the components tab exists. On a dev build on a scratch port (4197, started and stopped by the developer) the fixed test failed 2/30 for a second race: `controllerId` called `getComponentTreeV2` on the pre-hook stub before DevTools injected the hook; the helper now reads an empty tree until then. After both: preview 30/30 twice, dev build 30/30, whole file 2/2. The round 45 failure was most likely the same panel-mount race, which the slower dev server on 4173 made more likely.
