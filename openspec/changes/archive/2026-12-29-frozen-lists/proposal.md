## Why

Feature R101/16 (group 5, S). Depends on R101/1 (bytes); the last one that needs `hook.js`.

An item of a frozen array offers "Edit value" and "Delete", and a frozen object offers "Add property". The page refuses all three with a message.

## What Changes

- The items of a frozen array have no "Edit value" and no "Delete", the array has no "Add item".
- A frozen or sealed object has no "Add property".
- A value in a sealed object or array and the entries of a frozen Map or Set can really be changed; the hook refused them.
- Copy, Log to console and Watch stay as they are.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-live-state`: Frozen values offer no change, Nested values are edited by path

## Impact

- `src/hook/debug-values.ts`, `src/hook/property-path.ts`, `src/shared/types.ts`, `src/sidebar/components/property-list.ts`; the fixtures
- Bytes, measured in a scratch build: `hook.js` +74
