## Why

Feature R100/4 (group 2, review point 3, M). Depends on nothing.

A long frame names the component but not the method that took the time: that needs two clicks more. `Total` reads as if child components were in it.

## What Changes

- `Most time in: price-tag, 177 ms in 30 instances, 176 ms of it in binding()`, the last part only when one step took at least half.
- Column `Time` instead of `Total`, tooltip `Hooks and updates of this component. Without child components and event handlers.` Numbers and order stay.
- One instance: `Select in Components` (Alt+C) in the place of `Show instances`.
- The filter of the Waterfall takes `>1` as in the Timeline. Tooltip `Name, or >1 for rows longer than 1 ms`.

**Aurelia 1:** the same, with the hook names of Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `profiler-tab-ui`: Component behind a long frame; Sortable Ranked columns; Ranked components; Ranked in a narrow list; Ranked counts each component once; Filter components; One instance leads to Components

## Impact

- `src/panel/tabs/profiler-tab.ts|html`, `src/shared/profile.ts`, `src/sidebar/text-match.ts`
- Bytes: 0 in the hook files. `hook-agents.js` has 28 bytes left, so agents do not get the method in the line.
