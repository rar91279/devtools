# Design

## Context

`extractEnhancedDISnapshot` (`src/hook/install.ts`) returns `{ ...extractDependencies(controller), unavailableReason: 'v1' }` for a v1 controller, so the section says "Not available for Aurelia 1."; `extractDependencies` already reads `behavior.target.inject` but only as an array. `canShowContainer` (`inspector-view.ts`) excludes Aurelia 1. `findContainerId` (`src/hook/services.ts:351`) walks `controller.parent`, which v1 controllers do not have, so on v1 it answers `root:0` for every component. `collectV1` (same file) already lists v1 element containers with app registrations, nested by the DOM; `resolverInstance` (`src/hook/di.ts`) reads a v1 `StrategyResolver`'s instance without creating one. Aurelia 1 facts (checked 2026-12-07 in `e2e/fixtures/aurelia1-app/node_modules`): `Controller.container` (`aurelia-templating.js:2777`); `Container._resolvers` (Map), `root`, `parent` (`aurelia-dependency-injection.js:431-433`); `@autoinject` sets `target.inject` to an array (`:53`); a static `inject()` function is accepted (`:417`); resolver keys `Lazy`, `All`, `Optional`, `Parent`, `Factory`, `NewInstance` carry the inner `key`. Fixture: `counter` injects `EventAggregator`; `service-scope` injects `NewInstance.of(ScopedCounter)` and has its own container.

## Decisions

**D1 Dependencies.** The v1 snapshot is `{ version: 1, dependencies, containerHierarchy, availableServices }` with no `unavailableReason` when the read worked. `inject` is the array, or the result of calling a static `inject()` inside `try`. A key that is a v1 resolver (an object with `key` and a `get` function) is named `<Kind>.of(<key name>)` with `<Kind>` its constructor name when that name is longer than one character, else the key name alone.

**D2 Never create.** For each key the providing container is the first one along `parent` whose `_resolvers` has it (`containerDepth`, `containerInfo`); its instance is `resolverInstance(resolver)` (singleton or instance strategies), shown with `instanceName` and `instancePreview` as on v2; a transient or callback shows none. The v1 path never calls `container.get`.

**D3 Hierarchy and services.** The v1 container chain comes from the DOM: the component's container, then each ancestor element whose `au.controller.container` differs, then the app's root container; `ownerName` is the element name, `ownerId` its instance id. `availableServices` uses `services.availableServices(container)`, which already reads v1 containers.

**D4 Container lookup.** `findContainerId` on v1 walks from the component's host element up through `parentElement` and answers the first listed container (`collectV1` ids), `own` when it is the component's own; else `root:<app index>` with `own: false`.

**D5 Inspector.** `canShowContainer` drops the version check, so each dependency's Show in Services and the More actions item "Show in Services" (Alt+S) work on v1. "Not available for Aurelia 1." and `DIUnavailableReason` `'v1'` are removed; `EnhancedDISnapshot.version` is `1 | 2`.

## Copy

No new text. Removed: "Not available for Aurelia 1.". Used on Aurelia 1 for the first time: the DI section rows, "Show in Services", and the announcement "<name> has no own registrations, showing <container>".

## Risks

A v1 `inject()` function with side effects runs once per inspection; it is called inside `try` and is the same call Aurelia makes when it creates the component. v2 still resolves with `container.get` (backlog "round-19 candidates" 1).
