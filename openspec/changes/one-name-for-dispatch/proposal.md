## Why

Feature R101/9 (group 3, S). Depends on R101/1 (bytes).

The Timeline writes `click → dispatch increment`. The Profiler, the Performance track and a cause that was cut at 60 characters write `click → dispatch({ type: 'increment', …`.

## What Changes

- The label of an event is made with the same rule as in the Timeline before it is cut.

**Aurelia 1:** the same; the rule reads the expression as either version writes it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `performance-track`: Events track
- `component-update-highlighting`: Dispatch in the event of a cause
- `profiler-tab-ui`: Dispatch in the name of an activity

## Impact

- `src/hook/performance-track.ts`; `shortHandler` of `src/shared/cause-text.ts` now stands in the hook too
- Bytes, measured in a scratch build: `hook.js` +213
