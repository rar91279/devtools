## Why

The user (2026-12-18): "extend the Dependency injection pane with injected services and promote that to top level, as DI is a first-level citizen in Aurelia." Their screenshot shows `second-note` (v2 fixture, `?twoApps`) with a Container hierarchy and "No dependencies.".

Today the Aurelia 2 list of injected services comes only from the class's own static `inject` array (`extractEnhancedDependencies` returns nothing when `Type.inject` is missing). Modern Aurelia 2 code injects with `resolve()` in field initialisers, which leaves no trace, so almost every v2 component says "No dependencies." even when it holds the event aggregator, the router or the store. The section also sits inside the collapsed "Internals" group. The probe in design.md shows it: on the v2 fixture `counter`, `nav-bar`, `store-panel` and `second-app` all show nothing today; `second-note` really injects nothing.

Feature id: user request 2026-12-18 (DI first-level). No earlier backlog row.

## What Changes

- Hook, Aurelia 2: the declared list comes from the DI cache Aurelia writes on the class when it constructs it (`Type[Symbol.metadata]['au:annotation:di:dependencies']`), falling back to `Type.inject`. This covers static `inject`, `@inject(...)`, `design:paramtypes` and inherited injects with one property read.
- Hook, both versions: a new "Held services" list. Each own field of the view-model whose value is the very instance a container on the component's chain holds (a created singleton, an instance registration, an instance provider) is reported with the field name, the key name(s), the holding container's owner and the lifetime. No `container.get`, no `resolve()` on creating strategies (same rule as today). This is the only way to see `resolve()` injections at runtime.
- Inspector: "Dependency injection" leaves Internals and becomes a top-level section right after Properties, with one list "Injected services" (user decision 2026-12-18: the user-facing name is "Injected services", not "Held services"). It merges the declared dependencies (as today) and the services found in fields by identity (the resolve() case), one row per key, with the field name when one holds it. Each row names the field, links the key to its Services row (panel) and the owner to Components; the field itself is already expandable under Properties. The empty text becomes "Injects no services." and is only shown when both lists are empty.
- Services tab: the registration detail gains "Used by": the components (in the selected app) that declare the key or hold its instance, each a link that selects the component. One hook call per selected registration, not per component.
- Not changed: the Services tab name (user decision 2026-12-18: no rename), the Elements pane layout apart from the section move, the pre-hook.

Aurelia 1 and 2: both. v1 declared deps already work (static `inject`, `@inject`, `@autoinject` + `design:paramtypes`, Lazy/All/Optional/Factory/NewInstance/Parent); v1 gains Held services and Used by.

## Capabilities

### Modified Capabilities
- `di-introspection`: v2 declared list from the DI metadata cache; held services by identity; Used by lookup.
- `component-inspector`: Dependency injection as a top-level section; Held services rows; empty text.
- `services-tab`: Used by in the registration detail.

## Impact

- `src/hook/di-snapshot.ts`, `src/hook/di.ts`, `src/hook/services.ts`, `src/hook/install.ts` (one new call `getServiceConsumers`), `src/shared/types.ts` (`HeldService`, `EnhancedDISnapshot.held`).
- `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/components/inspector-view.ts|html`, `src/sidebar/styles/inspector.css`, `src/panel/tabs/services-tab.ts|html`.
- Tests: `tests/di-snapshot*.spec.ts`, `tests/inspector-view*.spec.ts`, `tests/services-tab*.spec.ts`, `e2e/tests/inspector-devtools.spec.ts`, `e2e/tests/services.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts`, layout e2e that asserts the section order.
- Docs: `docs/user-guide.md`, Antora inspector and services pages with refreshed shots.
- `build/hook.js`: budget 850 bytes (about 1,663 left under the 249,800 bar on HEAD `5e160c53`). No dependency, permission, manifest or pre-hook change.
