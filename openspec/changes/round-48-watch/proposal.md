## Why

Round 48 QA ran the full suite once: `e2e/tests/resources-devtools.spec.ts` "Aurelia 2: Show in Services on a resource local to service-scope selects that container" failed once because `openResources(port, 'local-tag,')` found no `local-tag` item in the Resources tab within 10 s; the file then passed 36 of 36 on four reruns. Round 48 changed nothing in the Resources tab or the hook's resource listing, so the cause is unknown and may be in the product (the Resources tab reading before the app's `service-scope` container is ready, or a read that is never repeated) or in the test (the tab opened before the panel is connected). A watch that fails once in a suite costs every QA run and can hide a real defect.

Roadmap feature id: `round-48-watch` (roadmap "Next: round 49", item 3). Dependencies: none; it runs after `date-value-editing` so its full-file loops do not share the fixture servers with that change's e2e work.

## What Changes

- Reproduce first: a failure diagnostic in the test (on timeout print the Resources tab's item labels, its loading or error state, the hook's `listResources` answer for `local-tag` and whether `service-scope` is rendered), then loops of the single test and of the whole file on the isolated fixture servers.
- If it reproduces: name the cause from the diagnostic and trace, write the failing test (unit for a product cause in the Resources tab or the hook's resource listing, or the corrected e2e wait on what the user sees), fix it, and run the loop again.
- If it does not reproduce: no code change; the diagnostic stays, the numbers go into design Results and the backlog, and it stays a watch for the round 49 QA full suite.

Not built: retries, longer timeouts without a cause, anything outside the test's path.

Aurelia 1: the Aurelia 1 tests of the same file are run in the file loop as neighbours; the failing test is Aurelia 2 only.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `resources-tab`: a resource local to a component's container is listed once the tab opens, also right after the panel opens.

## Impact

- `e2e/tests/resources-devtools.spec.ts`; possibly `src/panel/tabs/resources-tab.ts` or the hook's resource listing in `src/hook/`, with unit tests next to them. Decided by the cause.
- No new dependency, no permission, `hook.js` under 249,800 bytes, pre-hook at most 3840 bytes and unchanged.
