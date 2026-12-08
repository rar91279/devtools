# Design

## Context

HEAD `d4e7f20` (names binding, lines not). `findProvidingContainer` walks `container.parent` and returns the first with `has(key, false)` as `containerInfo`; `v1Dependency` walks `v1Resolvers(c).get(key)`. `containerOwners` names container owners for the hierarchy. `services.ts` `lifetimeOf(resolver, key)` names singleton, transient, instance, callback, array, alias without resolving. Injected rows render glyph, name link and instance preview.

## Decisions

**D1 One walk.** The existing walk continues past the providing container and collects every farther container whose own resolver map has the key (`shadowed`); no second walk. The providing resolver gives `lifetime` through `lifetimeOf`, exported from `services.ts` (one function for Services and DI).

**D2 Shape.** `EnhancedDependencyInfo` gains `answeredBy?: { ownerName?: string; ownerId?: string; isRoot: boolean; lifetime: ServiceLifetime | 'unknown' }`, `shadowed?: Array<{ ownerName?: string; ownerId?: string; isRoot: boolean }>`, `resolverText?: string`. Owners as `containerOwners` names them.

**D3 Resolver keys.** A resolver key is described, not looked up: `newInstanceOf`/`NewInstance.of` "a new instance for this component", `newInstanceForScope` "a new instance for this component's scope", `lazy` "resolved when first used", `optional` "undefined when not registered", `all` "every registration", `factory` "a factory". The inner key still gets its `answeredBy` where one exists.

**D4 Not registered.** No container has the key: a class key reads "not registered: Aurelia registers a class in the root container on first use"; other keys "not registered".

**D5 Row text.** One line under the name, `dep-from` class, `--text-faint`: "from " + owner link (`link-btn container-owner`, same select action as the hierarchy; in the pane it opens the panel) + " · singleton"; a second line "also registered in Root (not used)" only when `shadowed` is not empty. Getters per row in `inspector-view.ts` keep the template plain.

## Measurement

Not a recording path. The selection's DI read on `di-modes` (v2) and `service-scope` (v1), median of 7, before and after, expected within noise (one walk continues to the root, which the hierarchy read already does).

**Result** (headless Chrome, the hook injected into the page, `getEnhancedDISnapshot` called 200 times per batch, median of 7 batches, per call):

| Component | Before | After |
|---|---|---|
| `di-modes` (v2) | 0.120 ms | 0.117 ms |
| `service-scope` (v1) | 0.055 ms (2 dependencies) | 0.059 ms (3 dependencies) |

Within noise; the v1 row injects one dependency more after this change (`EventAggregator`, for the e2e).

## Implementation notes

- Aurelia 2 resolver keys (`lazy`, `all`, `newInstanceOf`, ...) keep their key and kind in a closure, so D3 applies to Aurelia 1 only; an Aurelia 2 resolver key reads "a resolver (lazy, all, optional, factory or a new instance), not a registration" and has no `answeredBy`.
- Every container registers `IContainer` as itself (Aurelia 2), and Aurelia 1 answers `Container` without a registration, so both read "this component's container" with no `answeredBy` or `shadowed`.
- On the v2 fixture `ScopedCounter` is also registered in Root (Aurelia registers a class there on first use), so service-scope's row reads "also registered in Root (not used)" too.

## Risks

- A container whose owner component was removed: owner unknown, the text says "a parent container" (unit-pinned with a live one; see roadmap "Could not verify").
