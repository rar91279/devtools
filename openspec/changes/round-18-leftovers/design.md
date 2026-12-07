# Design

## Context

Checked at `f0a7f52`.

- `buildV1Snapshot` (`src/hook/router-v1.ts:88`) sets the root `/` with `component: null` and `sources.set('/', { Type: null, ... })`; `router-tab.ts` `openSourceReason` answers "The root route has no component" for a v1 root without `component`. aurelia-templating-router sets `router.container.viewModel` to the view-model whose `configureRouter` ran (`aurelia-templating-router.js`, `this.container.viewModel = bindingContext`), and `Router.prototype` reads it back (`aurelia-router.js:2174`).
- `collectV1` (`src/hook/services.ts:205`) lists only controllers found as `el.au.controller` under the app host and nests them by `parentElement`; `v1ContainerId` (`:259`) looks for the same host and answers `root:<n>` when there is none. A routed view-model is created by `CompositionEngine.createController` with no element, a containerless one has a comment anchor, so neither is ever `el.au.controller`. `walkV1` (`src/hook/tree.ts:158`) already reaches both, with the parent row.
- `v1OwnerOf` (`src/hook/timeline.ts:209`) remembers a binding that `indexV1` did not find in `v1Misses` until `onTreeChanged`. The round 18 v1 lifecycle wrap (`patchV1Lifecycle`, installed whenever `deps.onError` exists) sees every v1 `attached`.
- `v1Dependency` (`src/hook/install.ts:1646`) names a resolver key `<Kind>.of(<keyName>)`; `showDependency` (`inspector-view.ts:867`) cuts the inner name back out with `/^\w+\.of\((.+)\)$/`.
- `openspec/specs/component-overlay` "Component type lookup" and "Aurelia 1 custom elements" still say `null` for v1; `overlay.ts:382` returns `v1ComponentType(c)` (round 18).

## Decisions

**D1 v1 root route.** `buildV1Snapshot` takes the view-model `router.container?.viewModel`. When it is an object: root `component` is `componentName` of the v1 app root controller whose `viewModel` is that object (`app` on the fixture), else the view-model's class name; the `/` source gets `Type` = its constructor (not `Object`). Otherwise both stay `null` and the panel keeps "The root route has no component". `getRouteSource('/')` without a target then returns that class through the existing source map. The panel needs no code change (its rule already reads `component`).

**D2 v1 Services tree by the component tree.** Export the v1 walk from `tree.ts` (`walkV1Controllers(roots)` yielding `{ controller, parent, appIndex }`, the generator `buildV1Tree` uses). `collectV1` walks the record's `aurelia.root` and lists a custom element whose own `container` is not the record's container and holds an app registration, with `parentId` the nearest listed walked ancestor, else the root id. `v1ContainerId` walks once, keeps a `controller → parent` map, and goes up from the controller to the first listed one (`own: true` when it is the component itself), else `root:<app index>`; a controller the walk does not reach answers `root:0` as today. The DOM scan goes. The Elements-only fallback (no app root, DOM scan tree) is unchanged: such pages have no `aurelia.root`, and `collectV1` lists only the root container there.

**D3 Missed listener.** The v1 lifecycle wrap's `attached` also clears `v1Misses` (one `new WeakSet()`, no walk). A listener that missed is then looked up again on its next event; a page that attaches nothing still costs one walk per tree change.

**D4 `registrationName`.** `EnhancedDependencyInfo.registrationName?: string`. `v1Dependency` sets it to `keyName` when the key is a resolver key; `showDependency(dep)` passes `dep.registrationName ?? dep.name`. The template passes `dep`, not `dep.name`. No v2 change (v2 names are the registration names).

**D5 Doc fixes.** `showOpenActions` JSDoc: "Hooks that do not report the class can never open it, so the actions are not shown". Main spec `component-overlay` through this change's delta.

## Copy

No new text. The v1 root row shows the app root's name (`app`) in its component column, as Aurelia 2 does, and its Open in Sources reads "Open app in Sources".

## Risks

- D2 walks the controller tree on each Services refresh instead of `querySelectorAll('*')`; the walk is the one the Components tab already runs and is no larger.
- D1: an app whose router sits on a child component of the root gets the class name, not the tree name, when no root controller holds that view-model; that is still the right class.
