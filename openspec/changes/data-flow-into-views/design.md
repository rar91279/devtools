# Design

## Context

HEAD `44e6b4e` (names binding, lines not). `reactivity.ts` `downstream(controller, reads, deps)` walks `bindingsOf(controller)` and pushes a hop per binding that `reads`, a child component hop (`listeners` from `reactsOf`) or an element hop; Aurelia 1 adds `v1Children`. `reads` is built per property from the binding's AST roots (`rootsOf(readAst(binding)).has(property)`) or from observer reads. Slice A (round 21) resolves upstream names with `whereIs(frame, name)` (`scope-chain.ts`) and gives repeat and `with` hops an item note. `tree.ts` `viewsOf(controller)` lists a template controller's rendered views. `DataFlowHop` has `componentId`, `componentName`, `property`, `expression`, `mode`, `binding?`, `note?`, `listeners`. Budget e2e: `reactivity.spec.ts` "getDataFlow stays within 50 ms for every fixture component". Architecture §4 unchanged; one optional field on `DataFlowHop`.

## Decisions

**D1 Follow a template controller.** In `downstream`, a binding that `reads` and whose target is a template controller (v2: `binding.target` is the controller's view model with `$controller.vmKind === 'customAttribute'` and `definition.isTemplateController`) adds a plain hop for the controller (`componentId: null`, `componentName` = the controller name, `expression` as written, e.g. `user of users`) and then reads `viewsOf(tc)` up to `VIEW_CAP = 200` views. For each view, its bindings count when `whereIs(viewScope, rootName)` resolves to the frame the controller added (the repeat local, the destructured names, the `with` context) or passes through to the owner's property. Hops from views get `depth = parent depth + 1`; a nested template controller inside a view recurses with depth + 1 (same cap shared).

**D2 Group.** View hops are grouped by `definition name + targetProperty + unparsed expression` (ASTs are shared between views). A group of n > 1 gets `note: in each of <n> items`; the Goes to count counts leaf hops after grouping. Reading stops after 200 views; the last line is `and <n> more` with n = remaining views.

**D3 Branches.** `if`/`else`, `switch` and `promise` follow only their rendered views (what `viewsOf` returns). `portal` follows its view. `au-slot` projections and `au-compose` end the chain (non-goal).

**D4 Aurelia 1.** For a `repeat.for` or `with` anchor (found as in slice A), read `viewSlot.children` up to the cap and apply D1 and D2 with the v1 scope lookup slice A uses.

**D5 Rows.** `inspector-view` renders a hop with `depth` indented one 12px step per level (`--space` indent rule of `design-constraints.md`); the controller hop is plain text, not a button.

## Copy

`repeat · user of users` (plain), then one step in `user-card · name` `in each of 4 items` `toView` `reacts: none`; `with · selected` then `span · text` `read through with`; `if · open` then the view's hops; `and 37 more`. Guide (Reactivity, Goes to): "…or "none". A binding into `repeat`, `with`, `if` or `switch` continues into its rendered views, one step in; identical bindings are grouped ("in each of 4 items") and at most 200 views are read." The Limits sentence about `repeat` and `if` views goes.

## Measurement

Before and after: (M1) slowest `getDataFlow` over every fixture component with `stressItems` on (median of 7; the e2e budget is 50 ms).

## Risks

- Medium: the 50 ms budget on large lists; the cap and grouping guard it, and M1 checks it.
- "n items" can be stale after a reorder until the next refresh (as slice A, accepted).

## Build notes

- The fixture renders 2 users, not 4, so the e2e checks "in each of 2 items".
- `DataFlowHop` gained three optional fields, not one: `depth`, `controller` (the plain controller hop, so the summary can count leaves) and `more` (the "and <n> more" line).
- A view binding counts when its root resolves (`whereIs`) to a frame a followed `repeat` or `with` added, or to the owner's property. `if` views add no frame. Grouping counts each hop once per view (two identical bindings in one view are one item).
- `switch` and `promise` are followed into their view, but the `case` and `then` controllers inside do not read the value, so the chain ends there. The guide names only `repeat`, `with` and `if`.
- Aurelia 1 owners keep template-controller bindings on the controllers of their view (`view.controllers[].boundProperties`), not in `view.bindings`, so before this change the v1 app had no `users`, `counter` or `showPanel` chain at all. These bound properties now add chains, and a child listed inside an `if` view is skipped by the DOM walk of `v1Children`.
- Only template controllers whose own binding reads the value are followed. A view under `if.bind="stress"` that reads `stressItems` is not part of the `stressItems` chain (accepted; listed in the guide's Limits).
