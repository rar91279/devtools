## Context
Checked at HEAD. `addSources` in `graph-model.ts` calls `link(source.id, next, hop.mode)` without `writes` and never turns the arrow; `addTargets` does both. `ReactivityGraph.values` reads `properties` and `bindables` only; the inspector holds `computedProperties` with `value`. architecture.md section 4: no contract changes.

## Verify first
- Failing tests for both directions: `value.two-way="counter"` seen from the child, and a `fromView` bindable seen from the child.
- What `computedProperties` holds while the Computed section is collapsed, and whether it is refreshed with the snapshot. When a value can be older than the bindables, leave it out rather than show an old one.
- Which calls the Reactivity rows use for Sources and Editor of a callback, a watcher and a getter. Reuse them through one callback of the view.

## Decisions
- Source hops: `writes` for `twoWay`; for `fromView` the arrow runs from the component to the source. This holds on every hop of the chain, not only the first.
- Getter value: only a value that is already there. Nothing is run for the graph, so a `pending` or missing value shows nothing. Hidden values stay hidden.
- Reason first: parts are ordered by "has a reason", then size, then name, and only when the structure changes. Boxes do not jump on a live refresh.
- Property choice: "price (not observed)" as text in the option, taken from the reason's short form.
- Not built: "Elements" for a page part. It would need new hook code to find the element.

## Checked while building
- The inspector reads `computedProperties` once per selection, also while Computed is collapsed, and not again when the component changes. So a value is handed to the graph only until the next change of the component (`currentComputed`); then the box shows none.
- A getter that is polled, or reads an object or array, can change without a report. Its value is left out from the start (`trackedGetters`).
- A value that goes away leaves its line empty, so no box moves. The structure of the graph no longer depends on whether a value is known.
- The rows open callbacks through `openMemberSource`; `openMember` of the inspector now does that for the rows and the graph and answers what went wrong, because an announcement behind a modal dialog is not heard.
- Without a project folder Editor leads to Settings, which would open below the dialog, so the graph closes first.

## Risks
- Turned arrows change columns: the parent of a `fromView` bindable stands to the right of it. That is the point.
