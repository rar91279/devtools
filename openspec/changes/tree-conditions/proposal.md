## Why
The Components tree shows `if` and `switch` without what they depend on, so a developer opens one after the other. Feature: ruling 22, round 95 item 11, the last and riskiest. Depends on: nothing.

## What Changes
- The condition of an `if` and the value of a `switch` stand muted behind the name in the tree, cut to the row, whole in the tooltip.

Aurelia 2 only in this round (ruling: Aurelia 2 first). Aurelia 1 rows stay as they are.

## Capabilities
### Modified Capabilities
- `component-tree`, `component-tree-ui`.

## Impact
`src/hook/tree.ts`, `src/shared/types.ts`, `components-tab.ts`, `tree-view.*`, `component-tree.css`. 387 hook bytes (253,587).
