# Design

## Context

HEAD `bff9546` plus `resources-view` (names binding, lines not). Architecture §4: pull through `inspectedWindow.eval`, read when the detail opens.

- `resources-view` adds `src/hook/resources.ts` (`listResources`, `ResourceRow` with `rendered` for elements and attributes).
- `expression.ts` reads an AST node's kind as `node.$kind || node.kind || node.type || constructor.name` (:9, :130) and already names `ValueConverter` (:60) and `BindingBehavior` nodes; v2 bindings expose `ast` (public), v1 bindings `sourceExpression`.
- Component bindings per controller: the same reads `reactivity.ts` and `template-snapshot.ts` use (`controller.bindings`, v1 `view.bindings`).

New `types.ts`: `ResourceUsage { key: string; components: Array<{ componentId: string; name: string; count: number }>; total: number; capped: boolean }`; hook member `getResourceUsage?(key: string): ResourceUsage | HookCallError`.

## Decisions

**D1 Elements and attributes.** Used in groups the rendered controllers whose `definition.key` is the resource by their owning component (the nearest custom element parent; the root app for top-level use), with a count each.

**D2 Converters and behaviours.** One walk over the bindings of every rendered component; for each binding, walk its expression (`ast` / `sourceExpression`) for `ValueConverter` and `BindingBehavior` nodes and count by name, attributed to the binding's owning component. `listResources` uses the same walk once to fill `rendered` on converter and behaviour rows (renamed "used n times" in the row text); `getResourceUsage(key)` returns the per-component list for one resource. Cap: 200 components, then `capped` and "and n more".

**D3 Budget.** `listResources` with the expression walk and `getResourceUsage` each stay under 50 ms on the v2 fixture with `stressItems` on (median of 7, asserted in e2e as in `resources-view`).

**D4 Panel.** Detail section "Used in" after Aliases: rows "user-list · 4", links select the component in Components (the existing `selectComponentById` shell path); empty: "Not used in what is rendered now."; the note from the proposal under the list. Never the word "unused".

**D5 Fixtures.** v2: one element registered in a component's `dependencies` (`local to`); v1: one `<require>` of an element or value converter in a component view. Fixture hints name them; rebuild `dist` and `dist-prod`.

## Measurement

`listResources` and `getResourceUsage` time on the v2 fixture with `stressItems` on (before: `resources-view`'s number; after: this item's), asserted under 50 ms.

## Risks

- Expression node shapes differ between versions and builds; only the kind reading `expression.ts` already uses is allowed, and the v1 production build of the fixture is not mangled (the v1 specs run on it three times).

## As built

- `ResourceUsage` carries `more: number` (components past the 200 cap) instead of `capped: boolean`, so the panel can say "and n more".
- One scan per app (`scanV2`/`scanV1` in `src/hook/resources.ts`) fills rendered counts, use counts and the containers to read. `listResources` keeps only each row's app index and class or `kind:name` keys; `getResourceUsage(key)` scans again, so it never holds controllers between calls (no retained detached components for the Memory tab to find).
- The Aurelia 2 scan uses the new `walkRendered` in `tree.ts`: the controller walk plus the DOM scan for routed and composed controllers, the same reach as the component tree. Elements on routed pages (`home-page`) now count as rendered too; before they read "not rendered".
- Owner rule: an element or attribute is used in the nearest custom element around it; a binding belongs to the element whose view holds it (a template controller's views belong to the element around the template controller). On Aurelia 1, bindings into a child's bindables sit on the child (`boundProperties`) and count for the template around it, and an interpolation's expressions are read from `parts`.
- Expression walk: `forEachResourceUse` in `expression.ts` uses the existing kind reading and a table of child fields per node kind.
- Converters and behaviors count by name (plus aliases), so two local ones with the same name in different components share a count (a `shortcut:` comment records it).
- Row words: "used n times" / "used 1 time" / "not used"; never "unused".
- The Aurelia 1 fixture has to name `components/local-tag` with `PLATFORM.moduleName` (in `service-scope.js`) so webpack bundles the module the view's `<require>` loads.

