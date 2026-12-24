## Why
The user: "can we also visualize initialization lifetime/hooks of selected components including times used for every hook. triggered by a button?" Feature: Lifecycle hooks section, round 94 item 10. Depends on: `hook-headroom-round-94`, `reactivity-graph-look` (its look), `profiler-components-table`.

## What Changes
- A button "Measure startup" in the Lifecycle hooks section of the Aurelia panel. It shows the startup of the selected component as a small time line: one row per step with a bar, own time and waiting apart, its children as one row, and the total.
- When the current profile already holds the component's activation, the time line shows at once, without a reload.
- The Profiler also times the constructor, `created`, `hydrating` and `hydrated` while it records.

Aurelia 1: constructor, `created`, `bind`, `attached`, `canActivate` and `activate`.

## Capabilities
### New Capabilities
- `component-startup`.
### Modified Capabilities
- `profiler-recording`.

## Impact
`src/hook/profiler.ts`, `vm-hooks.ts`, `inspector-view` (one callback bindable, as for the graph), a panel component `startup-line`, `components-tab.ts`, `profiler-tab.ts`. At most 900 hook bytes.
