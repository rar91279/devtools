## Why

Feature R101/5 (group 2, S). Depends on R101/1 (bytes).

A `<slot>` of Aurelia 1 with default content renders it in a view of its own. Its components are on the page but not in the tree.

## What Changes

- The components of the default content are children of the component that has the slot.
- Memory, Resources, the leak check, the overlay and the binding lookup walk the same views.

**Aurelia 1:** only for Aurelia 1; Aurelia 2 shows them already.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-tree`: Default content of an Aurelia 1 slot

## Impact

- `src/hook/tree.ts` (`v1Views`), the Aurelia 1 fixture
- Bytes, measured in a scratch build: `hook.js` +69
