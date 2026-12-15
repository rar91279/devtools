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

Developer (2026-12-15, `d4e821b5`):

- `viewReads` in `src/hook/reactivity.ts` walks the rendered views of the component's template controllers depth first (each view's bindings before its nested controllers, so a controller's own binding is read before a large repeat under it uses up the cap) and adds every root whose `whereIs` context is the view-model. It uses its own view counter against `VIEW_CAP` rather than the `Flow` object, because it runs once per component before the chains are built. Listeners give no root; view locals and `let` values resolve to another context and give no row.
- 1.1: the v1 fixture's `stressOn` is still read only by `<last-item if.bind="stressOn">` inside `<section if.bind="stress">`; no fixture change.
- Rows of `app` with `?stress&scopes`: v2 17 before, 23 after (`showSlow`, `stressOn` and four more read only in views); v1 16 before, 19 after.
- Budget, slowest `getDataFlow` over every component (466 v2, 439 v1), 3 runs each, production fixture build: v2 7.6 ms before, 9.7 ms after; v1 8.2 ms before, 10.2 ms after (bar 50 ms). `hook.js` 238,225 bytes (bar 249,800); pre-hook 3,753 bytes, unchanged.
- The v2 Goes to of `showSlow` is `if · (!many)`, then `if · showSlow`: `slow-panel` has no bindable, so no hop below the inner `if` (the e2e scenario is worded that way).
- Tests: `tests/hook-data-flow.spec.ts` 4 new (v1 nested `if`, v2 nested `if`, locals and `let`, cap), `e2e/tests/reactivity-devtools.spec.ts` 1 new on both fixtures; `reactivity.spec.ts` (row lists and the 50 ms budget) passes unchanged.
- 2.2: the Round 45 section of the backlog lists every decision and the manual checklist (g) to (j).

QA (2.1, 2026-12-15): 0 missed component rows in the round 45 full suite (780 tests; `failed-activation-row-devtools` passed, no "Row … missing" line) and 0 in `aurelia1-devtools`, `aurelia1-hook` and `force-branches-devtools` three times; closing the watch is proposed to the user. Data flow on 1000 components (`HOOK_MEASURE=1`, 3 runs) v2 `app` 0.7-0.8 ms, v1 `app` 5.3-5.5 ms, inside the round 44 ranges.
