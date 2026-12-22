## Why

Round 86 (D-2) replaced fixed waits only in the CI-flaky specs and deferred the rest. At HEAD `55451711` the e2e folder still has 154 `waitForTimeout` calls. A fixed wait is too short on a slow runner and wastes time on a fast one; the user now asks QA to run touched specs in a visible window and with `SLOW=4`, where fixed waits break first.

Round 86 QA also left two questions unchecked:
- Can the 3 s install wait in `evalHookAt` hit a frame that never gets hook.js (the highlight frame)?
- Do Map, Set and Date previews match the class-instance pattern of the Not observed mark? Checked at planning: no. `CLASS_PREVIEW` is `/^[A-Za-z_$][\w$]* \{/`, and Map and Set previews read `Map(2) {…}` and `Set(1) {…}` (`src/shared/value-preview.ts:183`, `:186`), so they never match. No work.

## What Changes

- The four specs with the most fixed waits get condition waits: `sidebar.spec.ts` (16), `plugins-devtools.spec.ts` (6), `aurelia1-devtools.spec.ts` (6), `console-references-devtools.spec.ts` (5). A wait that only lets time pass with nothing to check (for example "nothing happens within 500 ms") stays, with a short reason in the line.
- The highlight path: verify whether `highlightComponent` can call `evalHookAt` on a frame that is not an active frame and so waits 3 s for an install that never comes. Fix it panel-side only if it can.

## Capabilities

### Modified Capabilities
- `e2e-test-servers`: fixed waits replaced in the busiest specs.

## Impact

- `e2e/tests/sidebar.spec.ts`, `e2e/tests/plugins-devtools.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts`, `e2e/tests/console-references-devtools.spec.ts`
- maybe `src/sidebar/sidebar-debug-host.ts` (highlight frame), with a unit test
- 0 hook bytes.
