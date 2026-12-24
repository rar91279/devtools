## Why
The user decided on 2026-12-23: "build graph as prototype shows". The rows show one property as text; the graph shows how the properties, getters, callbacks and page parts of a component hang together. Feature: Reactivity graph. Depends on: `reactivity-row-reasons` (same reasons and words), `one-guide` (docs are written once).

## What Changes
- "Show graph" in the header of the Reactivity section (whole component) and in each open row (chain of that property), in the Aurelia panel.
- A view over the whole panel with SVG boxes, routed arrows, highlight, a details column, zoom, pan and Fit, as `docs/team/prototypes/reactivity-graph.html` shows. The prototype's pickers for panel size, theme and component and its split placement are demo controls and are not built.
- Live refresh from the data the rows already load.
- A command palette entry "Show reactivity graph".
- The prototype file and its build rule go once the view is built.

Not in this change: a button in the Elements pane or the Sources pane. The plan was to open the panel from the Elements pane, but Chrome does not let a pane switch to a panel: "Open in Aurelia panel" was removed for that reason (5e9de9cc) and `elements-sidebar` "No panel bar in the Elements pane" forbids it. No keyboard shortcut.

Aurelia 1: same graph, from the same `DataFlowSnapshot`; what the Aurelia 1 snapshot does not hold is not drawn.

## Capabilities
### New Capabilities
- `reactivity-graph`: model, layout, view, opening, refresh and limits.
### Modified Capabilities
- `devtools-panel`: one more palette action.
- `reactivity-section`: also loads while the graph is open.
- `release-packaging`: the prototype rule goes.

## Impact
New `src/panel/reactivity-graph/` (pure model and layout module, view element with its own html and css), `src/panel/main.ts`, `panel-app`, `components-tab`; `inspector-view` gets one callback bindable. About 25,000 UI bytes, estimated from the prototype. 0 hook bytes, no dependency, no permission.
