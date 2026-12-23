## Why

The GitHub unit runs 51288474202 (on 41979008) and 50937955701 (on 32af5f50) both failed the same seven tests: the v1 router patch test and six leak check tests. They pass locally because Windows runs the files in alphabetical order. The sharded e2e run 51288474099 had three flaky tests. Round 92 items 0b and 0c.

## What Changes

- Two unit spec files stop leaving state behind (the causes are proven, see design.md).
- Two e2e flakes get a proven test-side fix; the third is fixed only if the cold dev server start is confirmed, else recorded.
- No product code, no retry, no longer timeout as the only fix.

## Capabilities

### Modified Capabilities
- `test-type-checks`: spies and recordings end with their test.
- `e2e-test-servers`: polls that call the hook wait for it first.

## Impact

`tests/hook-app-events.spec.ts`, `tests/hook-overlay.spec.ts`, `e2e/tests/agent-tools-devtools.spec.ts`, `e2e/tests/exclude-rules-devtools.spec.ts`, `e2e/tests/open-template-devtools.spec.ts`. 0 hook bytes. Aurelia 1: no product change. No dependency.
