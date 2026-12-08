# Design

## Context

HEAD `6eca505` (names binding, lines not).

- The Elements pane fills Repeat context from `getOverrideContextForNode` (`sidebar-debug-host.ts`), hook `resolveOverrideContextFromNode` (`component-info.ts`). Step 0 uses `getNodeBindingInfo`, which only finds bindings that target the node; steps 1 and 3 look at `$au` on the node and its ancestors. A v2 repeat keeps its views on its anchor comment, not on elements, so for an element with no binding of its own and no custom element between it and the repeat the walk reaches the app's controller and returns no item.
- `install.ts` `nodeScopeChain` already finds the right view: from the nearest custom-element controller it visits `children` and `viewsOf(controller)`, skips child custom elements and synthetic views whose `nodes` do not hold the node, and keeps the deepest synthetic view that does.
- `scope-chain.ts` `itemContextOfScope(scope, controller)` turns a scope into the nearest repeat or `with` item.

## Decisions

**D1 One walk.** Extract `innermostViewHolding(node, component)` in `install.ts` (or a small sibling module if `install.ts` would need it twice anyway) from `nodeScopeChain`'s `visit`; `nodeScopeChain` calls it, and `createComponentInfo` receives it through its deps as it receives `scopeChain`. Why not a copy in `component-info.ts`: two walks would drift (round 26 rule: no second copy).

**D2 Order of steps.** Step 0 (a binding that targets the node) stays first, because it is exact for bound nodes. The new step runs next, on Aurelia 2 only (the node's nearest element with `$au['au:resource:custom-element']`), and returns `itemContextOfScope(view.scope, view)` when it finds a view and that gives an item. Otherwise the existing steps 1-3 run unchanged.

**D3 Child custom elements.** The walk starts at the nearest custom element above the node, so a node inside a repeat inside a child element gets that child's inner repeat item, never an outer one.

## Measurement

Not a recording path: one walk of the nearest component's views per Elements selection, only when step 0 found nothing.

## Risks

- A synthetic view without `nodes` (not yet activated) is skipped by `holds`; then today's steps run, as now.

## Results

- D1: the walk is `innermostViewHolding(node, component)` in `tree.ts`, next to `viewsOf`. `nodeScopeChain` and `resolveOverrideContextFromNode` both import it; a module import is simpler than a dep for a pure function.
- 2.1: the e2e failed on the starting hook (Repeat context had no `$index` row) and passes with the fix.
- 2.2 found a defect the plan assumed was not there: the Aurelia 1 `<li>` showed `$index`, `$first` and the rest but no `message`, because the owning-view step converted the override context, and that conversion drops `bindingContext`. That step now reads the item through `itemContextOfScope` and falls back to the old result when it finds none (a `with` view without a controller). A unit scenario covers it; the requirement says so.
- 3.1: the user guide and Antora Repeat context rows now say "or above the element selected in the Elements panel". No screenshot shows the changed case, so none was regenerated.
- 3.3: Senior Engineer review done by the developer on the diff, not by a separate reviewer.
