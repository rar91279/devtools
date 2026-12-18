## Context

"No dependencies." (`DI_UNAVAILABLE_MESSAGES.none` in `inspector-view.ts`) shows when the hook's `getEnhancedDISnapshot` returns an empty `dependencies` list and no `unavailableReason`. For Aurelia 2, `extractEnhancedDependencies` (`src/hook/di-snapshot.ts`) reads only `controller.definition.Type.inject` and returns `null` when it is missing. For Aurelia 1, `v1InjectKeys` reads `inject` up the prototype chain, or `design:paramtypes` when there is none.

Aurelia 2 facts (kernel 2.0.0-rc.2 in the fixture):
- `resolve(key)` calls `get` on a module-level "current container" during `container.invoke`; it leaves nothing on the class or the instance.
- `getDependencies(Type)` merges `Type.inject`, `@inject` (stored as `au:annotation:di:paramtypes` in `Type[Symbol.metadata]`), `design:paramtypes` and the parent class's list, and caches the result as `Type[Symbol.metadata]['au:annotation:di:dependencies']` on first construction.
- A singleton resolver turns into an instance resolver (strategy 0, `_state` = the instance) once created; instance providers (`INode`, `IController`, `newInstanceForScope`) hold their instance.

## Probe (2026-12-18, HEAD `5e160c53`, throwaway Playwright spec, deleted)

Production v2 fixture `/?twoApps` and v1 fixture `:4175/?twoApps&profile`, hook injected. For each component: today's `getEnhancedDISnapshot` names, own `Type.inject`, the v2 metadata cache, `design:paramtypes`, and an identity scan of the view-model's own fields against every instance held by a resolver on the container chain (own container up to the root).

| App | Component | Today | Metadata cache (v2) | Held services by identity | Registrations scanned / time |
|---|---|---|---|---|---|
| v2 | second-note | none | `[]` | none (only `text`) | 136 / 0.3 ms |
| v2 | second-app | none | `[]` | `service`=SecondService (root), `events`=IEventAggregator (root) | 124 / 0 ms |
| v2 | counter | none | `[]` | `ea`=IEventAggregator (root) | 210 / 0.8 ms |
| v2 | nav-bar | none | `[]` | `route`=ICurrentRoute (root) | 210 / 0 ms |
| v2 | store-panel | none | `[]` | `store`=IStore (root), `host`=INode (own) | 210 / 0.1 ms |
| v2 | service-scope | ScopedCounter (own, singleton), IContainer | ScopedCounter, IContainer | `counter`=ScopedCounter (root), `events`=IEventAggregator (own) | 213 / 0 ms |
| v2 | di-modes | RequestId (root, transient) | RequestId | `session`=SessionStore, `settings`=IAppConfig (root), `logger`=IScopedLogger (own); missed `request`, `clock`, `flags`, `greetings`, `fresh`; `getApi` is a function | 199 / 0.1 ms |
| v1 | second-note | none | n/a | none (only `text`) | 45 / 0.2 ms |
| v1 | counter | EventAggregator (root) | n/a | `ea`=EventAggregator (root) | 67 / 0 ms |
| v1 | nav-bar | AppRouter (root) | n/a | `router`=Router (root) | 67 / 0.1 ms |
| v1 | profile-card (`@autoinject` + `@lazy`) | EventAggregator, Lazy.of(ApiClient) | n/a | `ea`=EventAggregator; `getApi` is a function | 67 / 0 ms |
| v1 | service-scope | NewInstance.of(ScopedCounter), Container, EventAggregator (own, shadows root), Parent.of(EventAggregator) | n/a | `counter`=ScopedCounter (own), `events`=EventAggregator (own) | 70 / 0 ms |
| v1 | di-modes | 9 rows incl. All/Lazy/Optional/Factory/NewInstance | n/a | `session`, `settings`=IAppConfig, `scoped`=ScopedCounter (own) | 70 / 0.2 ms |

Read-outs:
- `second-note` (the screenshot) injects nothing on either version; "No dependencies." is true for it. Its parent `second-app` is the real case: 2 services via `resolve()`, none shown today on v2 (v1 shows them, it uses static `inject`).
- On v2 the metadata cache equals `Type.inject` for every fixture class (the fixture has no `@inject` or `emitDecoratorMetadata`); it adds `@inject`, `design:paramtypes` and inherited injects by reading Aurelia's own merge, and is present for every constructed class.
- The identity scan found every fixture `resolve()` of a singleton, instance or instance provider, on both versions, in under 1 ms for 45 to 213 registrations.
- The minified production build hides names (`uo`, `Xa`, `Iu`); the hook's `keyName` already maps these the way the Services tab does.

## Detection sources

| Source | Aurelia 2 | Aurelia 1 | Container / lifetime | Instance link |
|---|---|---|---|---|
| static `inject` | works (today) | works (today) | yes, resolver-map walk (`answerDependency`) | only when already created |
| `@inject(...)` decorator | partly today (only if it sets `inject`); works with the metadata cache | works (sets `inject`) | same | same |
| `design:paramtypes` / `@autoinject` | works with the metadata cache (needs `emitDecoratorMetadata`) | works (today) | same | same |
| constructor params without any of these | no (nothing to read) | no | - | - |
| interface keys (IEventAggregator, IRouter, IStore) | works as keys in any source above | n/a (class keys) | yes | yes |
| `resolve()` in field initialisers | partly: identity scan (singletons, instances, instance providers) | partly: identity scan (same code path) | the holding container; lifetime always singleton or instance | yes, the field is the instance |
| lazy / factory / all / optional / newInstanceOf / transient / callback | declared: kind known on v1, on v2 only "a resolver" (key in a closure); held: no (function, fresh object, or value derived from it) | declared: works today with kind text | v1 yes, v2 no for resolver keys | no |
| `#private` fields, services kept in nested objects or locals | no | no | - | - |

Identity scan false positives and limits:
- A singleton that reaches the field another way (a bindable, `parent.router`, assignment from a service) is reported as held. Mitigation: skip bindable names and `$controller`; label the group "Held services" ("this field holds the instance the container has"), never "injected".
- Aliases: one instance can sit under two keys (`ISettings` alias of `IAppConfig`). Report the nearest container's keys, all of them joined ("IAppConfig, ISettings").
- Own-container instance providers (`INode`, `IController`, `IHydrationContext`, `IRenderLocation`, `IPlatform`) match fields that store the host. They are true and kept; `$controller` is skipped.
- Transient and resolver-produced values are never matched; the declared list still shows them when declared.

## Decisions

### D1 Aurelia 2 declared list from the metadata cache
`own(Type[Symbol.metadata], 'au:annotation:di:dependencies') ?? Type.inject`, read without calling `getDependencies` (which would write the cache). About 60 hook bytes.

### D2 Held services by identity
One index per read: walk own container up to the root, `listRegistrations` per container, `resolverInstance`/`existingInstance` for held instances only (no `get`, no creating `resolve`), `Map<instance, {keys, container}>`. Then own enumerable fields of the view-model minus bindables and `$controller`; an object value found in the map, or an array whose items are all found (`all(...)`), is one `HeldService { field, keys, ownerName, ownerId, isRoot, lifetime, containerId }`. Same for v1 through `v1Resolvers`. Snapshot gains `held`. About 450 bytes.

### D3 Inspector placement
Move the section out of Internals to directly after Properties (before Custom attributes), expanded by default, its header count = declared + held. The Internals subtitle drops "dependency injection". Groups: "Injected services" (user decision 2026-12-18; declared and held merged by key, one row per key: field name when held, key link to Services in the panel, owner link to Components, lifetime), "Container hierarchy" (as today). Empty: "Injects no services." when both lists are empty. Panel-side only.

Rejected: keep it in Internals and only add rows (the user asked for top level); put it above Bindables (pushes the most used rows down on every component).

### D4 Services tab "Used by" (panel tab)
`getServiceConsumers(containerId, name)` walks the selected app's tree once, and for each component checks its declared keys and its held instances against the selected registration (key identity, or the held instance identity). Called once when a registration is selected, never per component from the panel. The detail lists "Used by" rows (component name links selecting it in Components; "declared" or "field <name>"). About 350 bytes.

Rejected: renaming the Services tab to "Dependency injection" (user decision 2026-12-18: no rename, see Decided question); a cross-component "who injects what" matrix (L, no ask).

### D5 Budget
Hook total 850 bytes against about 1,663 left on HEAD (`build/hook.js` 248,137 of 249,800). If D2 goes over 450, D4 waits and the user is asked.

Measured (2026-12-18): D1 and D2 together cost 789 bytes against the 510 budgeted (`build/hook.js` 248,308 → 249,097, 703 left under the bar). Most of it is the held scan itself: one index per read with alias keys, array items and lifetimes, plus the output shape. D2 runs one shared scan for both versions over the container parent chain (`resolverMap ?? v1Resolvers`), so no per-version wrapper. D1 reads `Type[Symbol.metadata]?.[key]` without the own-property checks (Aurelia writes the cache on the class it constructs). D4 (Used by, about 350) is not built: it waits for the user's decision. Aurelia 1 now names the root container "Root" also when an app root component uses it as its own (`second-app` on `?twoApps`), as Aurelia 2 does.

## Risks / Trade-offs

- [Identity scan names a singleton that was assigned, not injected] → bindables skipped, documented in the guide.
- [Metadata key is Aurelia-internal (`au:annotation:di:dependencies`)] → fallback to `Type.inject`; unit test with both shapes.
- [Owner differs between the two lists] → on v2 `service-scope` the declared row says ScopedCounter is answered by the `service-scope` container, while the probe's identity scan (own container first) found the instance under the root's resolver. Settled by the `services-double-registrations` probe (2026-12-18): the Root resolver holds the instance; `service-scope` registers ScopedCounter only after its constructor ran and never creates it. That change (built first in round 64) makes the declared row say Root; the held row names Root too.
- [Large apps, root with many registrations] → one index per read, O(registrations + fields); the probe measured under 1 ms at 213.

## Decided question

Rename the Services tab to "Dependency injection" (or "DI")? Decided by the user on 2026-12-18: no rename. "Services is a good naming for what it is — it shows services with their scopes and their containers. It has already helped 2 teams find double-initialised services that had to be singletons." The tab list, Alt+S wording, shortcuts docs and e2e stay as they are.
