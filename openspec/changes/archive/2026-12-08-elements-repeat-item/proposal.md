## Why

Selecting an element inside an Aurelia 2 `repeat.for` in the Elements panel shows an empty Repeat context when the element has no binding of its own and no custom element sits between it and the repeat (the v2 fixture's `<div repeat.for="team of teams" class="team">` under `?scopes`). The pane then does not say which `team` the element belongs to, although Scope chain already finds it.

Roadmap feature id: `elements-repeat-item` (roadmap "Next: round 27", item 1; backlog #135). Dependencies: none.

## What Changes

- On Aurelia 2, the hook's Repeat context lookup for an Elements selection (`resolveOverrideContextFromNode`) gains a step before its DOM walk: the innermost synthetic view whose nodes hold the selected node, found exactly as Scope chain with `{ nodeId }` finds it, and its item through `itemContextOfScope`.
- The "innermost synthetic view holding a node" walk moves out of `nodeScopeChain` into one function both use; no second copy.
- Pull on selection only; nothing runs otherwise. Aurelia 1 is unchanged (it already works through `findOwningViewOfNode`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Repeat context of an element inside a repeat view".

## Impact

`src/hook/install.ts` (`nodeScopeChain`, the shared walk), `src/hook/component-info.ts` (`resolveOverrideContextFromNode` and its deps), unit tests, one e2e on the v2 fixture. No UI text, permission, dependency or pre-hook byte.
