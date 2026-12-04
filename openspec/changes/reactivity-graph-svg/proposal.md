## Why

The inspector's Reactivity section (shipped as `reactivity-graph` step 1) answers "what reads this property" and "what does this getter read" as a three-level tree. Chains, such as a property that feeds a getter that feeds two bindings, have to be followed row by row. The user picked the SVG graph, step 2 of `reactivity-graph`, as item 3 of round 6.

Roadmap feature id: `reactivity-graph-svg` (roadmap "Next: round 6", item 3; `reactivity-graph` design Non-Goals "The SVG graph (step 2)"; backlog next-round #35).
Dependencies: `reactivity-inspection` (hook `getReactivity`, unchanged), `reactivity-section` (section, open behaviour, states). No hook change.

## What Changes

- The Reactivity section gets a view switch "List" / "Graph" (two `aria-pressed` buttons in the section body). The list stays the default and the only view below 480 px of inspector width (container query), so the narrow Elements pane is unchanged.
- The Graph view draws the existing `ReactivitySnapshot` as a left-to-right layered graph in hand-rolled SVG: properties (own and foreign) on the left, getters in the middle (one column per getter depth), readers (bindings and `@watch`) on the right, edges from what is read to what reads it.
- Hover or focus on a node highlights it, its edges and its direct neighbours and dims the rest. Click selects; double click or Alt+Enter opens with exactly the list's open behaviour (jump to the Template binding, or focus the key).
- Over 120 nodes the graph is not drawn: "Too many dependencies to draw (<n>). Use the list." with a "Show list" button.
- The chosen view is remembered per viewer (`au-devtools.reactivity.view`).
- Aurelia 1: unchanged ("Not supported in Aurelia 1." from the section).

Out of scope: zoom and pan, a cross-component or app-wide graph, force-directed layout, animation, exporting the SVG, the graph in the narrow sidebar, new data from the hook.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `reactivity-section`: ADDED requirements for the view switch, the graph layout, interaction, keyboard, the size cap and the remembered view.

## Impact

- UI: new pure module `src/sidebar/reactivity-graph.ts` (graph model and layout); `src/sidebar/components/inspector-view.ts|html` (switch and SVG), `src/sidebar/sidebar-app.css` (graph styles, tokens only), `src/sidebar/preferences.ts` (`PREF_REACTIVITY_VIEW`).
- Tests: `tests/reactivity-graph.spec.ts`, additions to `tests/inspector-view.spec.ts`; e2e additions to `e2e/tests/reactivity.spec.ts`.
- No contract, hook, permission or dependency change.
