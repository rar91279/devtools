## MODIFIED Requirements

### Requirement: Configured but inactive routes
The tree SHALL also list routes that are configured for an active route context but not currently rendered. They SHALL have `active: false`, no `componentId`, empty `params` and `queryParams`, and their configured `title` and `data`. Lazy routes that are not resolved yet SHALL appear with `component: null` and their configured path. A route whose entry is still an unresolved promise and has no known path SHALL appear with the path `(lazy)`.

#### Scenario: Sibling routes listed
- **WHEN** the fixture is on `/users/1`
- **THEN** the root node's children include `about` and the home route with `active: false`, next to `users/:id` with `active: true`

#### Scenario: Lazy route keeps its path
- **WHEN** the fixture is on `/users/1` and has never visited `/reports`
- **THEN** the root node's children include a node with `path: 'reports'`, `component: null` and `active: false`

## ADDED Requirements

### Requirement: Route config in the snapshot
Every `RouteNodeInfo` SHALL carry `config` with the effective `viewport` (`"default"` when not set), `transitionPlan` (a string, or `"ƒ"` for a function), `caseSensitive` and `nav`. It SHALL carry `id` only when it differs from the path, and `redirectTo` and `fallback` only when they are set. A function `fallback` SHALL be reported as `"ƒ <name>"`. All values SHALL be JSON-safe and SHALL be read through public `RouteConfig` members only.

#### Scenario: Config of an active route
- **WHEN** the fixture is on `/users/2` and `getRouterSnapshot()` is called
- **THEN** the `users/:id` node has `config.viewport` equal to `"default"`, a string `config.transitionPlan`, `config.caseSensitive: false` and `config.nav: true`, and has no `redirectTo` key

#### Scenario: Redirect route
- **WHEN** the fixture's redirect route `old-users` is configured with `redirectTo: 'users/1'`
- **THEN** its node has `config.redirectTo: 'users/1'`, `component: null`, `lazy: false` and `hooks: []`

#### Scenario: Function fallback and transition plan (unit test)
- **WHEN** a fake route config has a named function `fallback` and a function `transitionPlan`
- **THEN** the node has `config.fallback` starting with `"ƒ "` and `config.transitionPlan` equal to `"ƒ"`, and `JSON.stringify` of the snapshot round-trips

### Requirement: Lazy flag
Every `RouteNodeInfo` SHALL carry `lazy: true` when its configured component is a factory function that is not a custom element type, or a promise. Otherwise it SHALL carry `lazy: false`. The flag SHALL describe the configuration and SHALL stay `true` after the route has loaded.

#### Scenario: Lazy before and after loading
- **WHEN** the fixture snapshot is read before and after navigating to `/reports`
- **THEN** the `reports` node has `lazy: true` both times, `component: null` before and `component: 'report-page'` after

#### Scenario: Eager route
- **WHEN** the fixture snapshot is read on `/users/1`
- **THEN** the `about` and `users/:id` nodes have `lazy: false`

### Requirement: Router hooks in the snapshot
Every `RouteNodeInfo` SHALL carry `hooks`: the router hooks that run for the route, from the component prototype and from `@lifecycleHooks` classes, ordered `canLoad`, `loading`, `loaded`, `canUnload`, `unloading`, component before lifecycle. Each entry SHALL carry `name`, `owner` and `source` (`component` or `lifecycle`). `hooks` SHALL be `null` for a lazy route that has not loaded and `[]` for a redirect route.

#### Scenario: Component and lifecycle hooks
- **WHEN** the fixture snapshot is read on `/users/1`
- **THEN** the `users/:id` node's `hooks` contains `{ name: 'canLoad', owner: 'user-detail', source: 'component' }` and an entry with `source: 'lifecycle'` whose owner is the fixture's lifecycle-hooks class

#### Scenario: Inactive eager route
- **WHEN** the fixture snapshot is read on `/users/1`
- **THEN** the inactive `about` node has `hooks` as an array, not `null`

#### Scenario: Lazy route not loaded
- **WHEN** the fixture snapshot is read before `/reports` was visited
- **THEN** the `reports` node has `hooks: null`, and the lazy factory was not called (unit test with a spy factory)

### Requirement: Per-node read errors
If reading the config or the hooks of one route throws, the snapshot SHALL still be returned. That node SHALL carry `configError` or `hooksError` with the message, and the matching field SHALL fall back to its empty value (`config` with only the always-present keys at their defaults, `hooks: []`).

#### Scenario: Hooks getter throws
- **WHEN** a fake component prototype has a `canLoad` getter that throws (unit test)
- **THEN** `getRouterSnapshot()` returns `status: 'ok'`, and that node has `hooksError` with the message and `hooks: []`

### Requirement: Route source lookup
The hook SHALL expose `getRouteSource(routeId, target?)`. Without `target` it SHALL return the route's component class. With a number it SHALL return the function of the hook at that index in the node's `hooks`. With `'fallback'` it SHALL return the fallback function. It SHALL return `{ error }` for an unknown route id, an out-of-range index, a redirect route or a lazy route that has not loaded. It SHALL never call a lazy factory.

#### Scenario: Component class
- **WHEN** `getRouteSource(<id of users/:id>)` is called on the fixture
- **THEN** it returns the `UserDetail` class (the same value as the component definition's `Type`)

#### Scenario: Hook function
- **WHEN** `getRouteSource(<id of users/:id>, i)` is called with `i` the index of `canLoad` in that node's `hooks`
- **THEN** it returns `UserDetail.prototype.canLoad`

#### Scenario: Lazy route not loaded
- **WHEN** `getRouteSource(<id of reports>)` is called before `/reports` was visited (unit test with a spy factory)
- **THEN** it returns `{ error: 'Component is not loaded yet' }` and the factory was not called

#### Scenario: Unknown route
- **WHEN** `getRouteSource('/nope')` is called
- **THEN** it returns `{ error }` and does not throw
