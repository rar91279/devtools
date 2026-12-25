## Why
No test ever used the real chrome-devtools-mcp, and nobody knows whether an agent can open DevTools itself so that our tools appear. Feature: round 96 item 0, first of all. Depends on: nothing. Its result decides how item 1 loads its script and what item 9 writes.

## What Changes
- One trial with the real client on both fixtures, with its answers written into design.md.
- A test that starts the pinned client, lists our tools and calls one. It skips with a reason when the client cannot be fetched.

## Capabilities
### Modified Capabilities
- `agent-tools`, `e2e-test-servers`.

## Impact
New `e2e/helpers/mcp-client.ts` and `e2e/tests/agent-real-client.spec.ts`. No product code, no dependency, 0 bytes.
