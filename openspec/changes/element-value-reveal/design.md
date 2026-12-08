# Design

## Context

HEAD `bff9546` (names binding, lines not). Architecture §4: both new calls are pulls through `inspectedWindow.eval` on `__AURELIA_DEVTOOLS_GLOBAL_HOOK__`.

- `debug-values.ts` `setValueOnDebugInfo` (:245-258) gives a `Node` value `type: "node"`, `canExpand: true`, the constructor name as value, and registers it in `debugValueLookup` under its `debugId` (:337).
- `sidebar-debug-host.ts` `inspectVia(lookup, id)` (:145-147) evals `inspect(h[lookup](id))`; `revealInElements` (:1102) uses it with `getComponentHost`.
- `overlay.ts` `createOverlay` draws one box with a label for a controller (`highlight(req)`, :268; `controllerRect`, :92). `HighlightRequest { componentId }` (`types.ts:594`).
- `property-list.ts` row menu (`menuProperty`, :101-280) with the existing actions; rows render in `property-list.html`.

New `types.ts` hook API members: `highlightValue?(debugId: number | null): boolean`, `getValueNode?(debugId: number): Node | null`.

## Decisions

**D1 Hook lookup.** `getValueNode(debugId)` returns the lookup entry's value when it is a `Node` still in a document (`isConnected`), else null. `highlightValue(debugId)` with an `Element` draws the overlay box at `getBoundingClientRect()` with the label `tag#id` or `tag.firstClass` (truncated as component labels are) and returns true; a non-element, a detached node, an unknown id or null clears the overlay and returns false. It reuses the overlay's single host, palette and scroll follow; a component highlight replaces it and the reverse.

**D2 Panel.** A row with `type === 'node'` gets `mouseenter` → `HighlightService.enter(row.debugId)` and `mouseleave` → `leave(row.debugId)`: the service sends a numeric id to `debugHost.highlightValue`, so element rows share its rules (only while "Hover highlight" is on, pointer wins over focus, at most one eval per frame, leaving restores a focused tree row's box). Reveal in Elements clears the overlay first, as the other Reveal and Open actions do. The row menu adds "Reveal in Elements" for `node` rows only; it calls `debugHost.revealValue(debugId)` → `navigate(inspectVia('getValueNode', debugId))` and announces the result as the other Reveal actions do. Keyboard: the menu item is reachable like the others; focus on a node row does not draw the overlay (hover only, as tree rows).

**D3 Where.** Inspector property rows on both surfaces (component properties, bindables, custom attribute rows, expanded children). Not Store, Timeline, Messaging or Router values: they are sanitized copies without a live node.

## Measurement

Not a performance item; no measurement.

## Risks

- A stale `debugId` after the inspected values were dropped: D1 returns false and the row does nothing.
- Hidden elements (zero rect): the overlay draws nothing and returns true; Reveal still works.
