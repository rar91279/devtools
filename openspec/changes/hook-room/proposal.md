## Why

Feature R100/16 (group 7, decision of the user, M). Depends on nothing.

`hook.js` is full. Three answers that both experts want need room there.

## What Changes

- Merge repeated code in the hook with the same behaviour.
- No function goes, not even for agents. No higher bar and no new file.

**Aurelia 1:** the same behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-packaging`: Room in the hook is won without loss

## Impact

- `src/hook/`
- Bytes: fewer. Measured in a scratch build: one helper for the closed shadow host of `overlay.ts` and `updates.ts` gives 107 back (259,882 to 259,775). R100/17 needs about 110 for its first two answers and has 17 left before this item.
