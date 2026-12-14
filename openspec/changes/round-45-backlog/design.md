## Context

`buildDataFlow(controller, deps)` (`src/hook/reactivity.ts`, about line 539 at `38fd0d1b`) builds `own` from the roots of the controller's own bindings (`bindingsOf`), on Aurelia 1 from the `boundProperties` of the view's controllers whose source is the view-model, from `@watch` expressions and from getter observers; `ownKeys` keeps plain properties that are not bindables. Goes to already walks template-controller views (`hopsIn`, `renderedViews`, `readsThrough`, the `Flow` budget with `VIEW_CAP = 200`). So a property read only inside a view is followed by Goes to but never listed.

Architecture contracts (`docs/team/architecture.md` section 4): `getDataFlow` keeps its shape; no `types.ts` addition.

## Decisions

### D1 Collect view reads with the Goes to walk

While collecting `own`, walk the rendered views of the controller's template controllers (the same recursion `hopsIn` uses, nested controllers included) and add the roots of every non-listener binding whose `readsThrough(binding, frames, vm, null)` resolves to the view-model, that is, whose root is not a local of the view (`repeat` item, `with` value, `let`) and whose scope chain reaches the component. One walk, sharing one `Flow` budget object (`VIEW_CAP` views); when the cap is reached the walk stops and the list is what was found (no extra note; Goes to already says "and <n> more").

Why not list every own field of the view-model: it would add rows for internals no binding reads (services, caches) and break the rule "read by a binding, watcher or getter".

### D2 Aurelia 1

On Aurelia 1 the views of `liftsContent` behaviours (`if`, `repeat`, `with`, `compose` contents) hold the bindings; `renderedViews` already handles both versions. The v1 fixture's `stressOn` (read only by `<last-item if.bind="stressOn">` inside `<section if.bind="stress">`) is the e2e case if it is still read only there (re-grep); otherwise the fixture gains one such property (then rebuild the fixture before e2e).

### D3 Cost

The walk runs only while the Reactivity section is expanded (spec "Data flow list"). Budget: each `getDataFlow` read on the fixtures with `stressItems` stays under 50 ms (spec "Goes to into views", scenario "Budget"); measure before and after on both fixtures.

## Risks / Trade-offs

- More rows on components with large templates; the rows are sorted and the section loads only while expanded.
- A view binding whose scope is overridden by a `let` of the same name must not add a row: `readsThrough` already checks frames; a unit test pins it.

## Results

(Filled by the developer and QA: rows before and after on both fixtures, the budget numbers, the missing-row watch counts, the backlog updates.)
