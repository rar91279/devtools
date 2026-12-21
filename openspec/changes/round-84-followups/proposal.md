## Why

Round 85 carry-over. Round 84 QA passed with no open product defect, but the first CI runs on the round 84 HEAD (`gh run view 50898326674`, commit `e60ef0f6`, which already holds the local CI fixes d35c4d6f, dbbd7b2d, 511a39fa and 7a443591) still fail three tests after retries:

1. `aurelia1-devtools.spec.ts:482` filters Timeline titles with `^page load \/`, but cb8a4c28 (built after QA) renamed the row to "Page loaded at /", so the stray-title check fails on every run, locally too. A stale expectation, not a product defect.
2. `table-columns-devtools.spec.ts:152` on both fixtures: the Router history Time header cell is 87px and the row cell 84px on the Linux runner, so the header-equals-row check before the drag fails. d35c4d6f fixed Messaging and Store, not Router history.
3. Flaky on CI, passing on retry: `child-event-aggregators-devtools.spec.ts:50` (both fixtures, "1 published" missing within 10 s), `services-edit-devtools.spec.ts:84`, `failed-activation-row-devtools.spec.ts:16` (1 of 5 v1 panels), `inspector-devtools.spec.ts:272`, `messaging-devtools.spec.ts:144`, `two-apps-devtools.spec.ts:81`, plus round 84's list (dev-server-editor:98, site-access:107, sources-pane:146, messaging Alt+O:83, performance-track:150, update-causes:116).

Ponytail's unchecked doubt is settled at HEAD: `@aurelia/dialog` 2.0.0-rc.2 `DialogConfigurationStandard` sets `options.modal: true` and `DialogConfigurationClassic` sets `lock: true`, so with default settings every Standard dialog reads "modal" and every Classic one "locked". That is true, not a defect; whether to show only non-default words is ASK USER 1 (default: keep).

The post-QA commit 6c566992 (2.15) lengthened `router-inspection` "Route config in the snapshot" past the 500-character limit, so `openspec validate --all --strict` failed; the planning commit split the app-wide plan rule into its own requirement "Route's own transition plan" with a unit scenario.

## What Changes

- The v1 Timeline e2e accepts "Page loaded at /" instead of "page load /".
- The Router history header cells size like their row cells, so the Time column starts at the same width in both on every font.
- Flaky CI tests get their cause fixed where the log shows one (a wait on the hook state instead of a fixed timeout, a poll instead of a read); the rest stay listed for QA with their run ids.

## Capabilities

### Modified Capabilities
- `table-columns`: the Router history header and rows start at the same width, like Store and Messaging.

## Impact

`e2e/tests/aurelia1-devtools.spec.ts`, `src/panel/tabs/router-tab.css`, the flaky specs listed above. 0 hook bytes. Aurelia 1 and 2. No archive work: all round 84 changes were archived in round 84 (167aa065, cd7c87b2); 2.15 (6c566992) and 3.32 (cb8a4c28) were built after QA without a change and are covered by this round's QA run.
