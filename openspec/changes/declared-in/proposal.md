## Why

A component projected into another component's `<au-slot>` appears in the tree under the slot host, but its bindings read the view-model of the component whose template declared it. When a projected `<user-card name.bind="selected.name">` shows the wrong name, the inspector does not say whose `selected` that is.

Roadmap feature id: `declared-in` (roadmap "Next: round 27", item 5; backlog #71). Dependencies: item 4 (`inspector-view.html` changes, DI section first, then the header).

## What Changes

- Aurelia 2: the inspector header gets the line "Declared in <name>" when the component whose template declared the selected custom element differs from its nearest custom-element ancestor in the tree with framework elements skipped. The name is a link that selects that component in Components; in the Elements pane it opens the Aurelia panel with it selected, as the container hierarchy's owner links do.
- The declaring component is found on selection only, from the scope the element was rendered in, walking `scope.parent` to the first view-model whose `$controller` is a custom element that is not a framework element; repeat and `with` scopes inside the projection are walked through.
- Composed and routed content shows no line (its declaring component is already its tree parent once framework elements are hidden). Aurelia 1 shows no line (the v1 tree already follows the declaring template; user decision: no "Projected into" line). The guide says both.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Declared in line for projected content".

## Impact

`src/hook/component-info.ts` (`extractControllerInfo`), `src/shared/types.ts` (custom element info gains `declaredIn`), the one list of framework element names (moved from `components-tab.ts` to `src/shared`), `src/sidebar/components/inspector-view.html|ts` (header), the v2 fixture (`?slots`, `frame-box`), user guide and Antora. No permission, dependency or pre-hook byte; not a recording path.
