## Why
Three small findings of the 2026-12-23 market research, all authorized: P8 (booleans need typing), P9 (Save and Load arrows point the other way than Chrome's) and P12 (attribute rows do not say which element they sit on). Depends on: nothing.

## What Changes
- P8: the open editor of a boolean has a checkbox next to the text field.
- P9: the drawings of the Save and Load icons are swapped to match Chrome.
- P12: a custom attribute row in the component tree reads as in a template, for example `a[load]`. Search still finds it by the attribute name alone.

Aurelia 1: all three apply.

## Capabilities
### Modified Capabilities
- `component-live-state`: checkbox in the boolean editor.
- `timeline-tab-ui`: direction of the Save and Load icons, also used by the Profiler.
- `component-tree-ui`: host tag on attribute rows.

## Impact
`property-list.html|ts`, `styles/base.css`, `components-tab.ts` `toTreeItems`, `src/hook/tree.ts` and `v1.ts` (host tag). Hook budget 150 bytes for P12, 0 for the others.
