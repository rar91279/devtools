## Why
Dirty-checked properties make Aurelia poll them every 120 ms (Aurelia 1) or on a timer (Aurelia 2). The inspector marks them per component, but nothing says which components have them. Feature: component tree, round 94 item 7. Depends on: `hook-headroom-round-94`, `search-row-one-behaviour`.

## What Changes
- A search word `has:dirty` in Find component. It reads the page once when it is typed and again when the tree changes while it is in the field.

Aurelia 1 and 2.

## Capabilities
### Modified Capabilities
- `component-tree-ui`.

## Impact
One hook call `getDirtyChecked()`, `sidebar-debug-host.ts`, `components-tab.ts`. At most 400 hook bytes (sketch: 152).
