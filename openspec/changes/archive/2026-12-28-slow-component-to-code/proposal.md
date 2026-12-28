## Why

Feature R99/3 (group 1, review point 3, M). Depends on R99/1 (otherwise it names the wrong component).

The slow component is behind Ranked, and its detail there has no way to its code and no reason. "Average update <0.1 ms" beside 149 ms points away from the cause.

## What Changes

- Long frame: `Most time in: price-tag, 149 ms in 30 instances`, when one component took at least half of it. The name opens Ranked with that row.
- Component in Ranked: `Slowest step: binding(), <time> in 30 calls`, when one step took at least half of its own time.
- `Average update` goes when updates are less than a tenth of the total.
- Sources and Editor for that step, else for the class.
- `Show in Timeline` is hidden when the Timeline has nothing there.

**Aurelia 1:** the hook names of Aurelia 1 (`bind()`, `attached()`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `profiler-tab-ui`: Component behind a long frame; From a ranked component to its code; Show in Timeline from the Profiler

## Impact

- `src/panel/tabs/profiler-tab.ts|html`, `src/shared/profile.ts`
- Bytes: 0 in the hook files.
