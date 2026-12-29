## Why

Feature R102/11 (group 4, S). Depends on 1.

`aurelia_timeline` limits the payloads of an answer to 20,000 characters, but not the texts beside them. A row of the Aurelia warnings can hold 2,000 characters, and `rows` and `aurelia_read` `warnings` give up to 500 rows.

## What Changes

- The text of a warning, of an error and of a plugin share the limit with the payloads, the newest first.
- A cut row and the answer say `truncated`.
- Hidden values are hidden before the cut.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-tools`: Timeline rows action

## Impact

- `src/hook-plugins/agent.ts`, its tests, the page of the agent tools
- Bytes, measured: `hook-plugins.js` +116 to +122 of the 341 that item 1 leaves
