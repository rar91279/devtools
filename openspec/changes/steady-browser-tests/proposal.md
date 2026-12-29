## Why

Feature R102/13 (group 5, M). Depends on items 2, 3 and 11 only through shared files; build it after them.

Six browser tests failed once and passed on a second try. Each one is either a test that acts too early or a fault that a user can meet too.

## What Changes

- For each of the six the cause is found by reading the test and the product.
- A fault of the product is fixed there, with a unit test.
- A test waits for the state that its next step needs. No longer time limit, no retry, no fixed wait.
- Where no cause can be proven, nothing changes; what was ruled out is written down and the row stays open.

**Aurelia 1:** two of the six run on the Aurelia 1 fixture.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `e2e-test-servers`: An unsteady test is explained, not repeated

## Impact

- `e2e/tests/*.spec.ts`, `e2e/helpers`; product files only for a proven fault
- No hook bytes planned; `hook.js` has what the other items leave
