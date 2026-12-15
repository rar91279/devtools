## Why

Round 45 QA ran `aurelia1-devtools`, `aurelia1-hook` and `force-branches-devtools` three times: 166 passed, 2 failed once each, then 16/16 on 8 reruns each (about 1 in 11), in code round 45 did not touch:

1. `aurelia1-devtools` "Record where actions and messages come from: an addTodo and a counter publish list their app frames": the Store list stayed empty (the first poll for `['@init']`, 10 s).
2. `force-branches-devtools` "Aurelia 2 promise forced Rejected and a switch case forced, then each restored, with the forced badge".

A 1-in-11 failure is a cost on every QA run and hides real regressions. The cause is unknown: each is investigated and fixed in the test or the product, the reproduction first.

Roadmap feature id: `round-45-watch-flakes` (roadmap "Next: round 46", item 2). Dependencies: `e2e-server-isolation` first. Flake 2 is an Aurelia 2 test on `localhost:4173`, which in round 45 was the user's dev server, so it must be reproduced against the real preview build before anything else.

## What Changes

- Reproduce each flake in a loop (30 runs of the single test, headless, trace kept on failure) with a diagnostic line on failure: for flake 1 the hook's store records (`getStores`/store log) and the panel's Store tab state when the poll gives up; for flake 2 the force line's buttons and `aria-pressed`, the page's branch views and the selected row.
- Fix the cause: in the product when the panel or hook loses or never shows data a user would see (for example the Store tab not loading the log when Record origins was turned on just before it opened), in the test when it races the UI (for example pressing before the force line is bound to the new selection).
- If a flake does not reproduce in 30 runs on the isolated servers, it is recorded with the numbers and stays a watch for the round 46 QA; no speculative code.

Not built: retries (`retries` stays 0 locally), longer timeouts without a cause, anything outside the two tests' paths.

Aurelia 1 first: flake 1 is Aurelia 1 and goes first.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: the Store log shows the store's records when Record origins is turned on just before the tab opens.
- `component-inspector`: forcing a promise branch shows the forced state for the component just selected.

## Impact

- Likely `e2e/tests/aurelia1-devtools.spec.ts`, `e2e/tests/force-branches-devtools.spec.ts`; possibly `src/panel/tabs/store-tab.ts`, `src/hook/store.ts`, `src/sidebar/components/inspector-view.ts` force line, with unit tests next to them. Decided by the cause.
- No new dependency, no permission, `hook.js` under 249,800 bytes, pre-hook at most 3840 bytes.
