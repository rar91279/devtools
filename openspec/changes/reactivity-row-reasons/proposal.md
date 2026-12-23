## Why
The UX review of the indented Reactivity rows (round 92) left four small defects and one nice to have. Round 93 item 0. Feature: Reactivity section. Depends on: `reactivity-row-chains` (archived 2026-12-23).

## What Changes
- A `oneTime` binding says that later changes do not arrive, on the row and on nested steps.
- A row's own reason (Not observed, Dirty-checked) stands above the groups instead of under "Comes from".
- "Comes from" lists the parts of the component's own template that write the property (`two-way`, `from-view`).
- Every nesting level keeps a small indent at 280 px.
- A "reads" step shows the value when the inspector already has it, and page parts that look the same say their expression in the tooltip.

Aurelia 1: same rows and words, since both versions fill the same `DataFlowSnapshot`.

## Capabilities
### Modified Capabilities
- `reactivity-section`: reasons, own writers, narrow nesting, values on reads steps.

## Impact
`src/sidebar/flow-chains.ts`, `inspector-view.html`, `flow-steps.html`, `src/sidebar/styles/reactivity.css`, their tests. 0 hook bytes, no new page call.
