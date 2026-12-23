## Why

The archived change `e2e-flaky-causes` left task 3.2 open until the user pushed: "Read the next CI run on the branch". The user pushed after round 90. GitHub Actions (read-only, `rar91279/devtools`, both on `0ecfd033`):
- `main`, run 51187185057: 975 passed, 0 flaky, 36.1 min.
- `feat/aurelia-panel` (now deleted), run 51187175765: 971 passed, 4 flaky (each passed on retry): `agent-tools-devtools.spec.ts:155` (Aurelia 1), `aurelia1-devtools.spec.ts:675`, `performance-track-devtools.spec.ts:102`, `table-columns-devtools.spec.ts:152` (Aurelia 1, failed twice, passed on the second retry).

The planning read of the CI log gives the first failure of each:
1. `agent-tools-devtools:155` Aurelia 1: `runTool` at `:160` threw "Cannot read properties of undefined (reading 'tools')" for the whole 10 s poll: nothing answered `devtoolstooldiscovery` in the page. Cause not proven yet.
2. `aurelia1-devtools:675`: after Go with `/users/1`, the URL stayed `http://localhost:4175/` for 5 s; the Routes tree was listed when the failure was recorded. Likely Go before the Router tab had the router; to be proven.
3. `performance-track-devtools:102`: `announced(panel)` read "0 actions" instead of "Aurelia performance track on". The helper (`:28`) reads the first `[role=status]` of the panel, which can be another tab's status line (the Store's "0 actions"). Proven cause: the helper reads the wrong live region.
4. `table-columns-devtools:152` Aurelia 1: `kept('#panel-history')` was "" at `:208`. `:206` polls, but `:207` and `:208` read once right after reopening, before the Router history pane rendered. Proven cause: a one-time read instead of a wait on the state.

## What Changes

- Tick `e2e-flaky-causes` task 3.2 in its archive with the CI numbers above.
- Fix the two proven causes test-side: scope `announced` to the Settings dialog's own status line; poll `:207` and `:208`.
- Check causes 1 and 2 in code (design Verify first); fix only what is proven, record the rest in the backlog.

## Capabilities

### Modified Capabilities
- `e2e-test-servers`: one added requirement, waits on the shown state after reopening and announcements read from their own region.

## Impact

Tests only: `e2e/tests/performance-track-devtools.spec.ts`, `e2e/tests/table-columns-devtools.spec.ts`, maybe `e2e/tests/aurelia1-devtools.spec.ts` and `e2e/tests/agent-tools-devtools.spec.ts`. `openspec/changes/archive/2026-12-22-e2e-flaky-causes/tasks.md`. No product code unless Verify 1 or 2 proves a product cause (then unit first). 0 hook bytes.
