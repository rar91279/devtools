## Why

Round 86 QA ran the CI-flaky specs with `SLOW=4 --repeat-each=3` and the Aurelia 1 fixture x3. Four tests still fail sometimes:
- router-devtools:174 "Ctrl+F in the Router tab focuses Find route", 1 of 3 under `SLOW=4`, after the `realKey` focus fix in 6c9a96f9.
- router-devtools:159 "moving the tab to another app empties the Navigate field", 1 of 3 under `SLOW=4`: the 10 s poll still reads "no field", so the Router tab shows no Navigate field on the second app.
- router-devtools:185 (D3), fixed by `round-86-followups` F2 and only re-checked here.
- services-first-visit-devtools Aurelia 1 scenario c, 1 of 3 headless: the selection ends on `root:0`.

The user asked for these at their cause, not by a longer wait.

## What Changes

- Each of the three tests gets its cause written into design.md from the code and the round 86 QA notes, then a fix at that cause: a test-side wait for the state it reads, or a product fix when a real user would meet the same miss.
- No timeout is raised as the only fix.

## Capabilities

### Modified Capabilities
- `e2e-test-servers`: specs wait for the state they read after a page change.
- `panel-router-tab`: shortcuts stay away from the DevTools key forwarder; routes are read again once the app list has a router, and an older read's answer is dropped.

## Impact

- `e2e/tests/router-devtools.spec.ts`, `e2e/tests/services-first-visit-devtools.spec.ts`, maybe `e2e/helpers/devtools-cdp.ts`
- product code only at a shown cause: `src/panel/tabs/router-tab.ts`, `src/panel/tabs/services-tab.ts`, `src/sidebar/devtools-shell.ts`
- 0 hook bytes planned.
