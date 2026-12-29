## Why

Feature R101/8 (group 3, S). Depends on R101/1 (bytes).

A cleared number field reads "NaN → NaN" in Updates. In the track of Chrome's Performance panel an old object that is gone reads "(gone) → x".

## What Changes

- An old value that is the same as the new one or no longer alive is left out, in Updates, in the Performance track and for agents.
- Two different lists that look alike, "Array(3) → Array(3)", stay: they are two values.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-update-highlighting`: Value previews in the recent-updates read
- `performance-track`: Updates track

## Impact

- `src/hook/updates.ts`
- Bytes, measured in a scratch build: `hook.js` +43
