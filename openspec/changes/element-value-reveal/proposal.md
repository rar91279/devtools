## Why

A view-model property holding a DOM element (a `ref`, an injected `INode`, an element kept for a third-party widget) shows only `HTMLDivElement` in the inspector. The user cannot see which element it is or jump to it.

Roadmap feature id: `element-value-reveal` (roadmap "Next: round 24", item 2; closes backlog #56). Dependencies: none; before `hide-secrets-in-exports` (both touch `property-list.ts`).

## What Changes

- Hovering a property row whose value is an element draws the page overlay around that element (label: tag, then `#id` or the first `.class`); leaving the row clears it.
- The row menu of a node row gains "Reveal in Elements", which selects the node in the Elements panel.
- Hook: `highlightValue(debugId | null)` and `getValueNode(debugId)` through the existing debug value lookup; the overlay can draw a box for an element without a component.

## v1 behaviour

Debug values are shared by both versions; works on Aurelia 1 the same way.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Element values on the page".
- `component-overlay`: ADDED "Box for an element value".

## Impact

`src/hook/debug-values.ts` (lookup by `debugId`), `src/hook/overlay.ts` (element box), `src/hook/install.ts` (expose the two methods), `src/shared/types.ts` (hook API members), `src/sidebar/sidebar-debug-host.ts` (`highlightValue`, `revealValue` through `inspectVia`), `src/sidebar/components/property-list.ts|html` (hover and menu item); fixture `ref` on both fixtures if none exists; unit and e2e tests. No permission, dependency or pre-hook byte.
