# Design: services-tab

## Context

See proposal.md (Why). Facts that shape the approach, verified in `tmp/aurelia/packages/kernel/src/di.ts` and `runtime-html/src/renderer.ts`:

- `Resolver` has `_key`, `_strategy`, `_state`, `_resolving` (boolean) and `_cachedFactory`. In production builds every `_` name except the reserved `_state` is mangled. `ResolverStrategy` is `instance=0, singleton=1, transient=2, callback=3, array=4, alias=5`. On first resolve a singleton sets `_state` to the instance, `_cachedFactory` to the factory and `_strategy` to 0. A registered instance has strategy 0 and `_cachedFactory === null`.
- `createElementContainer` gives every custom element its own child container holding framework keys (`IController`, `IInstruction`, `IRenderLocation`, `IViewFactory`, `IAuSlotsInfo`, `INode` ...) as `InstanceProvider`-style resolvers. `CustomElementDefinition.dependencies` are registered into that container (`controller.ts:247`).
- `Aurelia.register(...)` writes into `aurelia.container`, which `getAppRecords()` returns as `record.container` (main-world-early-hook D4).
- `di.ts` (main-world-early-hook D5) already offers `resolverMap(c)`, `listRegistrations(c) -> { key, resolver }[]` and `resolverInstance(r) -> r._state`. Architecture §3.3 and the drift checklist forbid `_resolvers`/`_resolver`.
- `src/shared/types.ts` already has `ContainerInfo` (used by `EnhancedDependencyInfo`) and `AvailableService`. The UX file's proposed `ContainerInfo` would collide.
- The existing `extractAvailableServices` walks the container chain itself and marks `isFromAncestor`. The inspector section renders those rows today.

## Goals / Non-Goals

**Goals:**
- One per-container description function used by the hook method `listRegistrations(containerId)` and by the inspector's available-services data.
- Read-only inspection: no `container.get`, no `resolve`, no factory calls.
- Contracts that fit architecture §4/§4.1 (JSON-safe, `{ error }` results, `JSON.stringify` arguments) and the panel shell tab contract (tab slot, `split-pane`, `state-notice`, visibility event).

**Non-Goals:**
- A resolve-time tap (live instantiation events, "used by"). The 2 s re-pull covers instantiation for v1 of this tab.
- Lifetime for resolver classes other than `Resolver` (they show `unknown`).
- An "Include inherited" toggle in the tab (UX open question 1: own registrations only).

## Decisions

### D1. Two layers: `di.listRegistrations(c)` and `services.describeContainer(c)`
`di.ts` keeps its raw `listRegistrations(c)` (the only code that reads a registration map). New `src/hook/services.ts` exports `createServices(deps)` with an internal `describeContainer(container): ServiceRegistration[]` built on it, and the hook methods. The hook method `listRegistrations(containerId)` is `describeContainer(resolveContainer(containerId))`. `install.ts`'s `extractAvailableServices(controller)` becomes a loop over `controller.container` and its `parent` chain calling `describeContainer` and mapping rows to `AvailableService` (adds `lifetime`, `origin`, `instantiated`, drops `resource` rows, keeps `isFromAncestor` and first-seen-wins by name). This is the "same helper" the roadmap asks for.
- *Why keep the chain in the inspector* (UX §3.6 says own container): a component's own container holds only framework keys for almost every component, so own-only would empty the section that defect 3 is about. The tab is own-only; the inspector keeps today's inherited view.
- *Alternative:* the inspector calls the hook method with the component id. Rejected: ancestor containers that are not listed have no id.
- `deps`: `getAppRecords`, `walkControllers`, `getInstanceId`, `getControllerByInstanceId`, `toProperties` (the existing `convertObjectToDebugInfo` path that builds component properties with debug ids, so `<property-list>` expansion works unchanged), `di`. Pure over fakes in unit tests, like `timeline.ts`.

### D2. Lifetime and instantiation (mangling-safe)
For each `{ key, resolver }`:
- no own `_state` field -> `lifetime: 'unknown'`, `instantiated: null`. (As built: the first draft checked `constructor.name === 'Resolver'`, but the production fixture bundle minifies the class to `Be` while keeping `_state`; only `Resolver` has `_state` in the Aurelia sources.)
- `strategy = resolver._strategy ?? the single own property other than `_state` whose value is an integer 0..5`. Two or zero candidates -> `unknown`. (`_resolving` is boolean, `_key` is a key, `_cachedFactory` is an object or null, so in practice there is exactly one candidate.)
- Strategy 0: if some own property holds an object with a `construct` function -> `singleton`, `instantiated: true`; else `instance`, `instantiated: true`.
- Strategy 1 -> `singleton`, `false`. 2/3 -> `transient`/`callback`, `null`. 4 -> `array`, `count = _state.length`. 5 -> `alias`, `aliasOf = keyName(_state)`.

### D3. Names, key kinds, origin
- `keyName(k)`: `k.friendlyName` (string) -> `interface`; `typeof k === 'function'` -> `k.name`, `class`; string -> itself, `string`; else `String(k)`, `other`. Duplicates in one container get `#2`, `#3` in map order.
- Origin: string `au:resource:*` (or an alias to one) -> `resource`; other `au:*` -> `framework`; resolver without `_state` (InstanceProvider and other framework resolvers) -> `framework`; name in `FRAMEWORK_NAMES` -> `framework`; else `app`. Then, per container, an `app` row whose key or `_state` equals the `_state` of a `framework`/`resource` row takes that origin (as built: the production fixture minifies framework classes such as the `ITemplateCompiler` implementation or the binding behavior classes, which otherwise showed as app). The UI never classifies.
- `src/hook/framework-names.ts` exports a sorted `ReadonlySet<string>`. `scripts/gen-framework-names.ts` (run with `bun scripts/gen-framework-names.ts`) scans `tmp/aurelia/packages/*/src/**/*.ts` (skipping `__tests__`, `__e2e__`, `*.spec.ts` and comments) for `createInterface<...>('Name'` / `createInterface('Name'` (and the `tcCreateInterface` / `rtCreateInterface` aliases) and `export (abstract )?class Name`, and writes the file. `tmp/` is not committed; the output is. A unit test pins a few names (spec "Registration origin").

### D4. Containers and ids
- `listContainers()`: for each version-2 record at index `i` (version 1 records are skipped, keeping the index) emit `{ containerId: 'root:i', label: i ? 'Root container (app i+1)' : 'Root container', componentId: null, parentId: null, ownCount }`. Then walk `walkControllers([record.aurelia.root.controller])`; for each custom-element controller whose `container` differs from its parent's and whose own description has an `app` row or a `resource` row other than its own `definition.key` (every element container registers its own resource key), emit `{ containerId: getInstanceId(c), label: c.definition.name, componentId: same, parentId: nearest emitted ancestor from the walk's parent chain, else 'root:i', ownCount }`.
- `resolveContainer(id)`: `root:i` -> `getAppRecords()[i].container`; else `getControllerByInstanceId(id)?.container`; missing -> `{ error: 'container-not-found' }`.
- `findContainerId(componentId)`: walk `controller.parent` from the component until a controller whose id is in a fresh `listContainers()` result; fall back to its app root.

### D5. State read and edit
`getServiceState(containerId, name)` finds the row by name (with suffix), requires `instantiated === true`, takes `di.resolverInstance(resolver)` and returns `toProperties(instance)`. `setServiceProperty(containerId, name, property, value)` applies the same branch as `setPropertyById` (controller-component-tree D7): `$observers[property]?.setValue(value)` if present, else assign. Nested values are expanded through the existing debug-id path, unchanged.

### D6. Types (`src/shared/types.ts`, block `// services-tab`)
```ts
export type ServiceLifetime = 'singleton' | 'transient' | 'instance' | 'callback' | 'alias' | 'array' | 'unknown';
export type ServiceOrigin = 'app' | 'framework' | 'resource';
export interface ServiceContainerInfo {           // named to avoid the existing ContainerInfo
  containerId: string; label: string; componentId: string | null; parentId: string | null;
  ownCount: Record<ServiceOrigin, number>;
}
export interface ServiceRegistration {
  name: string; keyKind: 'interface' | 'class' | 'string' | 'other';
  lifetime: ServiceLifetime; origin: ServiceOrigin; instantiated: boolean | null;
  aliasOf?: string; count?: number;
}
// AvailableService gains optional: lifetime?: ServiceLifetime; origin?: ServiceOrigin; instantiated?: boolean | null;
// AureliaHooks gains optional:
//   listContainers(): ServiceContainerInfo[] | HookCallError
//   listRegistrations(containerId: string): ServiceRegistration[] | HookCallError
//   getServiceState(containerId: string, name: string): Property[] | HookCallError
//   setServiceProperty(containerId: string, name: string, property: string, value: unknown): { ok: true } | HookCallError
//   findContainerId(componentId: string): { containerId: string; own: boolean } | HookCallError
```
UX open question 3 is answered: `listContainers` is added (the tree needs it). `getServicesSnapshot()` was not chosen, so the list of one container can refresh alone every 2 s.

### D7. UI
- `src/panel/tabs/services-tab.{ts,html}` replaces the shell's Services placeholder. Outer `split-pane` (start / detail), inner `split-pane` with `storage-key="services-start"` (tree / list). Reuses `tree-view`, `state-notice`, `<property-list>` (read-only for Registration, editable for State), inspector `.section` markup, row CSS shared with Timeline/History rows. Template logic through getters (`visibleRegistrations`, `headerSummary`, `stateMarker`, `showStateSection`).
- Filters live in the tab: chips in `au-devtools.services.filters` (JSON, try/catch, defaults on error, shell helper), text filter not persisted, 150 ms debounce, `<mark>` highlight.
- Pulls: on `au-devtools:visibility` visible, Refresh, coalesced `tree-changed` (250 ms), after edits; 2 s interval for the selected container only while visible (UX open question 2, accepted as `shortcut: polling, replace with a resolve-time tap`). Selection and focus follow 150 ms after arrowing.
- `panel-app.showContainer(componentId)`: calls `findContainerId`, activates the Services tab through `tab-bar`, selects and focuses the row, announces the fallback message when `own` is false. `<inspector-view>` shows "Show container" (Alt+S) and "Open in Services" only when its host provides `showContainer` (the panel), so the sidebar stays unchanged.
- `SidebarDebugHost` gets five wrappers, mapped with `isHookCallError`; `chrome.*` stays in that file.
- Unsupported: the tab reads the shell's detected `aureliaVersion` (as the Router tab does) and shows "Not supported in this version" when it is 1, so no extra debug-host wrapper for `getApps()` is needed.
- As built: the tab also stays idle while another panel tab is active (`panel-app.activeTabChanged` calls `onTabActive()`), `property-list` gained a `setValue` binding for State edits, the tree uses `tree-view`'s default full expansion instead of depth 2, list selection follows focus immediately, the text filter refines only the selected container's tree count (others count by category from `ownCount`, `shortcut:` comment in the code), and the < 400px container popover is not built (chips shorten to Fw/Res and the origin column hides).

### D8. Fixture
As built: the production build minifies these class names, so `main.ts` also publishes `window.__fixtureServiceNames` and the e2e specs look rows up by those names. `e2e/fixtures/aurelia-app/src/services.ts`: `AuthService` (`loggedIn = false`, `user = null`, `login()` sets both), `ApiClient`, `IAppConfig = DI.createInterface<AppConfig>('IAppConfig')`, `ScopedCounter`. `main.ts` registers `Registration.singleton(AuthService, AuthService)`, `Registration.transient(ApiClient, ApiClient)`, `Registration.instance(IAppConfig, { apiUrl: '/api' })` and the new `service-scope` element, whose `dependencies` hold `Registration.singleton(ScopedCounter, ScopedCounter)`. `app.html` gets `<service-scope>` and a `.login-btn` whose handler does `this.container.get(AuthService).login()` (the app injects `IContainer`, never `AuthService`, so the singleton stays unresolved until the click).

## Risks / Trade-offs

- [The framework name list goes stale on Aurelia upgrades, and an app class named like a framework class (`Router`) is labelled framework] -> The generator is one command; the Framework chip shows everything anyway. Noted in README.
- [Another resolver class in a future Aurelia version could hold an integer 0..5 by chance] -> Only `constructor.name === 'Resolver'` objects are read; unit test with a mangled fake.
- [2 s re-pull costs a container walk while the tab is visible] -> One container only, no timers when hidden (architecture §6); unit tests assert idle while hidden.
- [JIT-registered keys appear only after first resolve (capabilities §0.3)] -> Accepted: a never-resolved, never-registered class is not a registration.
- [Inspector keeps the inherited chain while the tab is own-only] -> Different questions ("what can this component inject" vs "what does this container own"); recorded in D1.

## Migration Plan

Additive. Old `AvailableService` fields stay; new fields are optional, so export/import of old sessions keeps working. Rollback is reverting the change's commits.
