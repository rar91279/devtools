## Why

Round 87 (`fixed-waits-sweep`) replaced the fixed waits in the four busiest spec files; 129 `waitForTimeout` calls are left at HEAD `c494507b`: 69 in 36 files under `e2e/tests` and 60 in `e2e/docs/screenshots.spec.ts`. A fixed wait is either too short on a slow runner (the flaky failures of rounds 85 to 87 under `SLOW=4`) or wastes time on a fast one. Only 7 of the 69 carry a comment that says why they wait.

## What Changes

- Every `waitForTimeout` in `e2e/tests` is replaced by a wait for the state the test reads next (`expect.poll`, `toHaveText`, `toBeVisible`, a hook read), the way `fixed-waits-sweep` did it.
- A wait that checks that something does not happen stays, with a one-line comment that says so.
- `e2e/docs/screenshots.spec.ts` (60 calls, settling before a picture; only QA runs it) is not in this change: deferred until the screenshots show flakiness.

## Capabilities

### Modified Capabilities
- `e2e-test-servers`: condition waits in every spec under `e2e/tests`.

## Impact

Test code only: the 36 files under `e2e/tests` that call `waitForTimeout`. No product code, no hook bytes. Developers write the waits and never run Playwright; QA runs the touched files headless, `HEADED=1` and `SLOW=4`.
