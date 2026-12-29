## Why

Feature R101/4 (group 1, S). Depends on R101/1 (bytes).

When a label comes first, each row of a repeat reads the same: `order-card Type:`. The text is there to tell the rows apart.

## What Changes

- When all items of a repeat that have a text have the same one, none is shown.
- One item alone keeps its text.
- Agents get the same, because both read `getItemTexts`.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-tree`: Item texts that tell nothing apart

## Impact

- `src/hook/item-text.ts`
- Bytes, measured in a scratch build: `hook.js` +108
