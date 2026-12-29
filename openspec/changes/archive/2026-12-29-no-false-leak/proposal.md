## Why

Feature R101/12 (group 4, S). Depends on R101/1 (bytes).

The leak check can report components that nobody leaks: those an open Aurelia 2 dialog keeps in a cached `if`, and, right after a Profiler recording stopped, some that nothing holds.

## What Changes

- An open dialog counts as part of the app, as on Aurelia 1.
- When components are left after the usual collections, the panel runs one more full collection before the report.
- Nothing is hidden: what is still in memory is still reported.

**Aurelia 1:** the dialog part is there already; the collection part is the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `leak-check`: Classification after garbage collection; Collection by allocation; Rare false report is documented

## Impact

- `src/hook/leaks.ts`, `src/shared/leak-evals.ts` (panel and agents)
- Bytes, measured in a scratch build: `hook.js` +29; the collection costs none
