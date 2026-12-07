# Design

## Context

Written against the code as round 20 leaves it (moves only). Framework internals, fixture installs:

- Aurelia 2 (`@aurelia/runtime` 2.0.0-rc.2): `Scope` has public `parent`, `bindingContext`, `overrideContext`, `isBoundary` (scope.ts:13-19; unmangled in `dist/esm/index.mjs:46-91`). `getContext` (scope.ts:21-67, index.dev.mjs:174-205) checks the override context, then the binding context, walks `parent` until a boundary, and falls back to the boundary's context. `fromParent` creates non-boundary scopes (scope.ts:105-110). `AccessThis` with ancestor n walks `parent` n times (index.dev.mjs:841-857).
- runtime-html: a CE scope is `Scope.create(instance, null, true)` (index.dev.mjs:4787); on activate a CE gets `scope.parent = parentScope`, a CA takes the parent scope, a synthetic view the given scope (4995-5008). Repeat views are activated with the repeat CA controller as parent (9192, 9220); `createScope` is `Scope.fromParent(parentScope, new BindingContext(local, item), new RepeatOverrideContext())` (9635-9640); `RepeatOverrideContext` has own `$index`, `$length`, `__items__` and prototype getters `$odd $even $first $middle $last $previous` (9430-9462). `With` uses `Scope.fromParent($controller.scope, value)` (9650-9692). `Repeat.forOf` is public (index.mjs:7377), `views` public (repeat.ts:76). Bindings keep their scope in `_scope`, mangled to `s` in index.mjs (PropertyBinding :2012 and the other binding classes).
- Aurelia 1: `createOverrideContext` returns `{ bindingContext, parentOverrideContext }` (aurelia-binding.js:38-43); `getContextFor` walks `parentOverrideContext`, override context first (45-67); bindings store the scope as `this.source` (4985-4993). `Controller.bind` gives the component's own view `createOverrideContext(vm)` with `__parentOverrideContext` (aurelia-templating.js:2843-2847), a boundary unless `inheritBindingContext`. Repeat item contexts: `createFullOverrideContext` puts the item on the bindingContext and sets own `$index`, `$first`, `$last`, `$middle`, `$odd`, `$even` (aurelia-templating-resources.js:434-457); `with` uses `createOverrideContext(value, parentOverrideContext)` (~398).

## Decisions

**D1 Module.** `src/hook/scope-chain.ts`, created once in `install()` with the deps it needs (value conversion from `debug-values.ts`, controller lookup):
- `scopeOf(binding)`: v2 `binding._scope ?? binding.s`; v1 `binding.source`; else null.
- `whereIs(start, name, ancestor = 0)`: v2 copies `Scope.getContext` (override context first, stop at `isBoundary`, ancestor walks `parent`); v1 copies `getContextFor`. Returns `{ frame: number, where: 'override' | 'binding' } | null`, the frame index into `framesOf(start)`.
- `framesOf(start)`: nearest first. v2 follows `scope.parent` to the end (the frames past the first boundary are `beyondBoundary: true`); v1 follows `parentOverrideContext`.

**D2 Frame labels.** v2: walk from the start controller up `.parent`; a controller whose `scope` is the frame names it. Synthetic view under a CA whose `definition.name === 'repeat'`: kind `repeat`, label `repeat.for="<unparse(repeat.forOf)>" · item <i+1> of <views.length>` with `i = views.findIndex(v => v.scope === frame)`. Under `with`: kind `with`, label `with.bind="<expression>"` from the parent's binding whose `target` is the With view-model and `targetProperty === 'value'`. Custom element: kind `component`, label `<name> view-model`, `componentId`. Otherwise kind `context`, label `Context object`. v1: the own-view context with `__parentOverrideContext` is a `component` frame with `boundary: true`; a context with an own `$index` is `repeat` (label `repeat.for="<local> of <expression>" · item <$index+1> of <$length>` when the repeat is found through the anchor, else `repeat item <n>`); `v1ControllerOf(bindingContext)` gives a component; else `Context object`. The boundary tag is shown only where the version marks one.

**D3 Rows.** Own enumerable keys of the binding context, then of the override context, through the existing value conversion and caps; for a v2 repeat frame also `$first $last $middle $even $odd` read from the prototype getters; `__items__`, `bindingContext` and `parentOverrideContext` are never rows. `hidden` lists row names that a nearer frame also has (found with `whereIs` from the start). Rows are `canEdit: false` and have no Log action.

**D4 Start points.** `{ componentId }`: v2 the controller's `scope` (the boundary) and its `parent` chain; v1 the controller's view override context. `{ nodeId }` (an Elements selection that is not a component): v2 the scope of the innermost synthetic view containing the node (tree.ts `viewsOf` plus children); v1 the owning view's override context.

**D5 Repeat context.** `overrideContextOf` returns the rows of the nearest `repeat` or `with` frame (`framesOf(start)` from the component's own scope parent on v2; including the item local on v1). The log target `{ kind: 'context' }` resolves to the same frame. The sidebar's "binding context" pseudo component takes the same frame. The section keeps its name and place.

**D6 getFromScope.** Uses `whereIs` on `scopeOf(binding)`; every binding-scope read in `src/hook` goes through `scopeOf`.

**D7 UI.** `inspector-view` Internals gets a "Scope chain" subsection after Reactivity, loaded on expand through `getScopeChain`; hidden when the chain has one frame; Internals subtitle adds "scope chain". One disclosure per frame, all at the same level, rows one 12px step in, property-list read-only. The nearest repeat frame starts collapsed (its values are in Repeat context). Error: the shared state-notice with retry-label `Scope chain`.

## Copy

- Header `Scope chain` with the frame count.
- Intro, component: `Bindings on <user-card> look up names in these scopes, nearest first. The component's own template sees only its view-model.`
- Intro, node: `Bindings on <li> look up names in these scopes, nearest first.`
- Frames: `user-card view-model` + tag `this component` (title `Its values are under Properties`, not expandable); `repeat.for="user of users" · item 3 of 10`; `with.bind="address"`; `app view-model` + tag `boundary` + text button `Select`; `Context object`.
- Divider after the first boundary: `Reached only with $parent`; frames below dimmed.
- Shadowed row tag `hidden`, title `A nearer scope also has user; bindings read that one.`

## Risks

- Round 20 moves: edit `component-info.ts` and `expression.ts`, not `install.ts` line numbers.
- Custom template controllers and `au-compose` frames read `Context object`; acceptable.
- Large repeat items: rows go through the existing caps; `__items__` never read.
- Repeat context content changes (v2 gains data, v1 the item); `tests/inspector-view.spec.ts` cases on Repeat context keep their shape.

## As built (2026-12-07)

- Boundary and divider: bindings on the host element start one frame above the component's own frame, so they reach every frame up to and including the first boundary after it (Aurelia 2 `getContext` returns the boundary's context). Only frames past that boundary are `beyondBoundary`; for the fixture user-card, app is a reachable boundary and no divider shows. `hidden` counts the same frames.
- The section loads with the other Internals sections (one `getScopeChain` call per selection), because it must know the frame count to stay hidden.
- Aurelia 1 repeat frames read `repeat item <n>`; the `repeat.for` text needs the comment anchor that `data-flow-scopes` finds (marked `shortcut:` in `scope-chain.ts`).
- `{ nodeId }` on Aurelia 1 starts at the owning component's view, not at a repeat item view inside it (marked `shortcut:` in `install.ts`); on Aurelia 2 it starts at the innermost synthetic view holding the node.
- Frame rows go through `convertObjectToDebugInfo`, so `_`-prefixed keys (`__items__`) and functions never become rows; component frames also leave out `$`-prefixed view-model keys, as Properties does.
- Shadowed rows carry the new optional `Property.tag`, rendered by `property-list` after the value.
